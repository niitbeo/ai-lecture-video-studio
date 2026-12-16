export default async function StudioLogin({searchParams}:{searchParams:Promise<{next?:string;error?:string}>}) {
  const params = await searchParams;
  return <main style={{maxWidth:420,margin:'15vh auto',padding:24}}>
    <h1>Đăng nhập Studio</h1>
    <p>Nhập mã truy cập do quản trị viên cung cấp.</p>
    {params.error && <p role="alert">Mã truy cập chưa đúng. Vui lòng thử lại.</p>}
    <form action="/api/studio-session" method="post">
      <input type="hidden" name="next" value={params.next || '/'} />
      <label>Mã truy cập<input name="token" type="password" required autoComplete="current-password" style={{display:'block',width:'100%',margin:'12px 0',padding:10,border:'1px solid #64748b',borderRadius:8}} /></label>
      <button type="submit" style={{padding:'10px 20px',background:'#2563eb',color:'white',borderRadius:8}}>Đăng nhập</button>
    </form>
  </main>;
}
