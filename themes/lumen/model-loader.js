import { MODEL } from './data.mjs'

const COMPATIBLE_MODEL = 'Qwen2.5-0.5B-Instruct-q4f32_1-MLC'
const WASM_COMMIT = '5b7251f3bdce957be2a7bf73a6f6c560d9874df4'
const STALL_TIMEOUT = 90_000

function modelSources(record) {
  const wasm = new URL(record.model_lib)
  const official = { label: '官方模型源', record }
  const cdn = {
    label: '备用 WASM 源',
    record: {
      ...record,
      model_lib: `https://cdn.jsdelivr.net/gh/mlc-ai/binary-mlc-llm-libs@${WASM_COMMIT}${wasm.pathname.replace('/mlc-ai/binary-mlc-llm-libs/main', '')}`
    }
  }
  const mirror = process.env.NEXT_PUBLIC_LUMEN_MODEL_MIRROR?.trim()
  if (!mirror) return [official, cdn]

  const base = new URL(mirror.replace(/\/+$/, '') + '/', window.location.origin)
  if (base.protocol !== 'https:' && base.origin !== window.location.origin) {
    throw new Error('备用模型地址必须使用 HTTPS。')
  }
  const wasmFile = wasm.pathname.split('/').at(-1)
  return [official, {
    label: '站点备用模型源',
    record: {
      ...record,
      model: new URL(record.model_id + '/resolve/main/', base).href,
      model_lib: new URL('wasm/' + wasmFile, base).href
    }
  }, cdn]
}

function loadWorker(create, model, config, onProgress) {
  const worker = new Worker(new URL('./ai.worker.js', import.meta.url), { type: 'module' })
  return new Promise((resolve, reject) => {
    let timeout
    let settled = false
    function finish(error, engine) {
      if (settled) return
      settled = true
      clearTimeout(timeout)
      worker.removeEventListener('error', workerError)
      worker.removeEventListener('messageerror', workerError)
      if (error) {
        worker.terminate()
        reject(error)
      } else {
        resolve({ engine, worker, model })
      }
    }
    function workerError(event) {
      finish(new Error('网页 AI 的 Worker 加载失败。' + (event.message || '')))
    }
    function resetTimeout() {
      clearTimeout(timeout)
      timeout = setTimeout(() => finish(new Error('模型下载或初始化超时。')), STALL_TIMEOUT)
    }

    worker.addEventListener('error', workerError)
    worker.addEventListener('messageerror', workerError)
    resetTimeout()
    create(worker, model, {
      appConfig: config,
      initProgressCallback(report) {
        if (settled) return
        resetTimeout()
        onProgress(report)
      }
    }).then(engine => finish(null, engine), error => finish(error))
  })
}

function mayRetry(error) {
  return /fetch|network|cors|timeout|超时|download|http status|404|403|502|503|504/i.test(String(error))
}

export function loadErrorMessage(error) {
  const detail = String(error?.message || error).slice(0, 155)
  if (mayRetry(error)) {
    return '模型下载失败，请检查网络后重试。若持续失败，请联系站点作者检查模型源。'
  }
  if (/ChunkLoadError|loading chunk|Worker 加载失败/i.test(detail)) {
    return '网页 AI 组件加载失败。请刷新页面后重试。'
  }
  if (/GPUDevice|out of memory|device (was )?lost|显存/i.test(detail)) {
    return '显卡内存不足或 WebGPU 设备已断开，请关闭其他高占用页面后重试。'
  }
  return '模型加载失败：' + detail
}

export async function createLocalModel({ restoreOnly, onProgress }) {
  if (!window.isSecureContext) throw new Error('请通过 HTTPS 访问后启用网页 AI。')
  const adapter = await navigator.gpu?.requestAdapter()
  if (!adapter) throw new Error('此设备没有可用的 WebGPU。请使用支持 WebGPU 的浏览器并开启硬件加速。')

  const model = adapter.features.has('shader-f16') ? MODEL : COMPATIBLE_MODEL
  const { CreateWebWorkerMLCEngine, hasModelInCache, prebuiltAppConfig } = await import('@mlc-ai/web-llm')
  const record = prebuiltAppConfig.model_list.find(entry => entry.model_id === model)
  if (!record) throw new Error('当前 WebLLM 版本缺少所需的模型。')
  const sources = modelSources(record)
  let firstError
  for (const { label, record } of sources) {
    const config = { ...prebuiltAppConfig, model_list: [record] }
    // The cache key is the original artifact URL, so browsers keep existing weights.
    const cached = await hasModelInCache(model, config).catch(() => false)
    if (restoreOnly && !cached) continue

    onProgress({ cacheState: cached ? 'cached' : 'missing', progress: 0, status: `${label} · ${cached ? '正在恢复' : '正在下载'}` })
    try {
      return await loadWorker(CreateWebWorkerMLCEngine, model, config, report => {
        const progress = Math.max(0, Math.min(100, Math.round((report.progress || 0) * 100)))
        onProgress({ progress, status: `${label} · 加载 ${progress}%` })
      })
    } catch (error) {
      if (!mayRetry(error)) throw error
      firstError ||= error
    }
  }
  if (firstError) throw firstError
  return null
}
