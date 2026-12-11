import { useEffect, useRef, useState } from 'react'

export const THEME_COLORS = [
  ['#a34e70', '玫瑰'],
  ['#406b9c', '雾蓝'],
  ['#407e6b', '松绿'],
  ['#775797', '烟紫']
]

const DEFAULTS = { background: 'blush', font: 'lanting', size: 16, glass: 84, motion: true, color: '' }
const PREF_KEY = 'personal-v6-appearance'
const ASSET_OPTIONS = { bg: 'background', font: 'font' }

function normalizePrefs(prefs) {
  return {
    background: ['blush', 'cloud', 'night', 'custom'].includes(prefs.background) ? prefs.background : DEFAULTS.background,
    font: ['lanting', 'system', 'serif', 'custom'].includes(prefs.font) ? prefs.font : DEFAULTS.font,
    size: Math.min(19, Math.max(14, +prefs.size || DEFAULTS.size)),
    glass: Math.min(96, Math.max(10, +prefs.glass || DEFAULTS.glass)),
    motion: prefs.motion !== false,
    color: /^#[0-9a-f]{6}$/i.test(prefs.color) ? prefs.color.toLowerCase() : ''
  }
}

function openAssetDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('personal-v6-assets', 1)
    let blocked = false
    request.onupgradeneeded = () => request.result.createObjectStore('assets')
    request.onblocked = () => {
      blocked = true
      reject(new Error('IndexedDB is blocked'))
    }
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      if (blocked) request.result.close()
      else resolve(request.result)
    }
  })
}

async function accessAsset(kind, file) {
  const db = await openAssetDB()
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction('assets', file ? 'readwrite' : 'readonly')
      const store = transaction.objectStore('assets')
      const request = file ? store.put(file, kind) : store.get(kind)
      transaction.oncomplete = () => resolve(request.result)
      transaction.onabort = () => reject(transaction.error || request.error)
    })
  } finally {
    db.close()
  }
}

// Read the vertical-metrics version of the supplied horizontal-use font and
// remove incompatible vertical tables if Chromium would reject vhea 1.1.
function horizontalFontBuffer(buffer){
 const input=new DataView(buffer);
 if(buffer.byteLength<12||![0x00010000,0x4f54544f,0x74727565].includes(input.getUint32(0)))return buffer;
 const n=input.getUint16(4);
 if(n<1||12+16*n>buffer.byteLength)return buffer;
 const tables=[];
 for(let i=0;i<n;i++){
   const p=12+i*16,tag=String.fromCharCode(...new Uint8Array(buffer,p,4)),offset=input.getUint32(p+8),length=input.getUint32(p+12);
   if(offset+length>buffer.byteLength)return buffer;
   tables.push({tag,offset,length});
 }
 const vertical=tables.find(t=>t.tag==='vhea');
 if(!vertical||vertical.length<4||input.getUint32(vertical.offset)!==0x00010001)return buffer;
 const keep=tables.filter(t=>!['vhea','vmtx','VORG','DSIG'].includes(t.tag));
 if(!keep.some(t=>t.tag==='head'))return buffer;
 const align=x=>(x+3)&~3;
 let total=12+16*keep.length;
 for(const t of keep){t.dest=total;total+=align(t.length)}
 const output=new ArrayBuffer(total),bytes=new Uint8Array(output),out=new DataView(output);
 out.setUint32(0,input.getUint32(0));out.setUint16(4,keep.length);
 const power=2**Math.floor(Math.log2(keep.length));
 out.setUint16(6,power*16);out.setUint16(8,Math.log2(power));out.setUint16(10,keep.length*16-power*16);
 let headOffset=-1;
 const sum=(start,end)=>{let s=0;for(let i=start;i<end;i+=4)s=(s+out.getUint32(i))>>>0;return s};
 keep.forEach((t,i)=>{
   const p=12+i*16;
   for(let j=0;j<4;j++)bytes[p+j]=t.tag.charCodeAt(j);
   bytes.set(new Uint8Array(buffer,t.offset,t.length),t.dest);
   if(t.tag==='head'){headOffset=t.dest;out.setUint32(t.dest+8,0)}
   out.setUint32(p+4,sum(t.dest,t.dest+align(t.length)));out.setUint32(p+8,t.dest);out.setUint32(p+12,t.length);
 });
 if(headOffset>=0)out.setUint32(headOffset+8,(0xb1b0afba-sum(0,total))>>>0);
 return output
}

async function prepareAsset(kind, file) {
  if (kind === 'font') {
    return new FontFace('PersonalUserFont', horizontalFontBuffer(await file.arrayBuffer())).load()
  }
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    return url
  } catch (error) {
    URL.revokeObjectURL(url)
    throw error
  }
}

function releaseAsset(kind, asset) {
  if (!asset) return
  if (kind === 'bg') URL.revokeObjectURL(asset)
  else document.fonts.delete(asset)
}

export function useAppearance() {
  const [prefs, setPrefs] = useState(DEFAULTS)
  const [loaded, setLoaded] = useState(false)
  const [bgUrl, setBgUrl] = useState('')
  const [hasFont, setHasFont] = useState(false)
  const [status, setStatus] = useState('')
  const [uploading, setUploading] = useState('')
  const assets = useRef({})
  const preferences = useRef(DEFAULTS)
  const lifetime = useRef(null)
  const saving = useRef(false)

  function applyAsset(kind, asset) {
    releaseAsset(kind, assets.current[kind])
    assets.current[kind] = asset
    if (kind === 'bg') setBgUrl(asset)
    else {
      document.fonts.add(asset)
      setHasFont(true)
    }
  }

  useEffect(() => {
    const scope = {}
    lifetime.current = scope
    let saved = DEFAULTS
    try {
      saved = normalizePrefs({ ...DEFAULTS, ...JSON.parse(localStorage.getItem(PREF_KEY) || '{}') })
    } catch {}
    preferences.current = saved
    setPrefs(saved)
    setBgUrl('')
    setHasFont(false)

    const restore = async kind => {
      try {
        const file = await accessAsset(kind)
        if (!file) return false
        const asset = await prepareAsset(kind, file)
        if (lifetime.current !== scope) {
          releaseAsset(kind, asset)
          return false
        }
        applyAsset(kind, asset)
        return true
      } catch {
        return false
      }
    }
    Promise.all([restore('bg'), restore('font')]).then(([bg, font]) => {
      if (lifetime.current !== scope) return
      if ((!bg && preferences.current.background === 'custom') || (!font && preferences.current.font === 'custom')) {
        setStatus('无法读取已保存的背景或字体，请重新导入。')
      }
      setLoaded(true)
    })
    return () => {
      lifetime.current = null
      releaseAsset('bg', assets.current.bg)
      releaseAsset('font', assets.current.font)
      assets.current = {}
    }
  }, [])

  function update(next) {
    const value = normalizePrefs({ ...preferences.current, ...next })
    preferences.current = value
    setPrefs(value)
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify(value))
      return true
    } catch {
      setStatus('浏览器无法保存外观偏好。')
      return false
    }
  }

  async function upload(kind, file) {
    if (!file || !loaded || saving.current) return
    if (kind === 'bg' && (!/\.(png|jpe?g|webp)$/i.test(file.name) || file.size > 16 * 1024 * 1024)) {
      setStatus('请选择不超过 16 MB 的 PNG、JPG 或 WebP。')
      return
    }
    if (kind === 'font' && (!/\.(ttf|otf|woff2?)$/i.test(file.name) || file.size > 25 * 1024 * 1024)) {
      setStatus('请选择不超过 25 MB 的字体文件。')
      return
    }
    const scope = lifetime.current
    saving.current = true
    setUploading(kind)
    setStatus('正在保存…')
    let asset
    try {
      asset = await prepareAsset(kind, file)
      if (lifetime.current !== scope) return
      await accessAsset(kind, file)
      if (lifetime.current !== scope) return
      applyAsset(kind, asset)
      asset = null
      if (update({ [ASSET_OPTIONS[kind]]: 'custom' })) {
        setStatus(kind === 'bg' ? '背景已保存到当前浏览器。' : '字体已保存到当前浏览器。')
      }
    } catch {
      if (lifetime.current === scope) setStatus(asset ? '浏览器无法保存该文件，请检查存储权限或可用空间。' : '无法加载此文件，请换一个文件重试。')
    } finally {
      releaseAsset(kind, asset)
      saving.current = false
      if (lifetime.current === scope) setUploading('')
    }
  }

  return {
    prefs, bgUrl, hasFont, status, loaded, uploading, update, upload,
    reset() {
      if (update(DEFAULTS)) setStatus('已恢复默认外观。')
    }
  }
}
