import Head from 'next/head'
import {useRouter} from 'next/router'
export function Style(){
 const {basePath}=useRouter()
 return <Head><link rel="stylesheet" href={`${basePath||''}/personal/theme.css`}/></Head>
}
