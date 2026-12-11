(() => {
  const script = document.currentScript;
  const base = new URL('.', script.src);
  if (document.querySelector('[data-moma-launcher]')) return;
  const preference = 'moma-widget-seen:' + base.pathname;
  const button = document.createElement('button');
  button.dataset.momaLauncher = '';
  button.type = 'button';
  const logo = document.createElement('img');
  logo.src = new URL('assistant-logo.png', base).href;
  logo.alt = '';
  logo.width = logo.height = 38;
  const label = document.createElement('span');
  button.append(logo, label);
  const frame = document.createElement('iframe');
  frame.title = 'MoMA 接入助手';
  frame.hidden = true;
  Object.assign(button.style, {position:'fixed',right:'16px',bottom:'16px',zIndex:'2147483001',display:'flex',gap:'6px',alignItems:'center',color:'#143f45',font:'600 14px system-ui',background:'white',border:'1px solid #c1d8d4',borderRadius:'28px',boxShadow:'0 4px 20px #153e392b',padding:'2px 15px 2px 5px',cursor:'pointer'});
  Object.assign(frame.style, {position:'fixed',right:'12px',bottom:'72px',width:'min(530px,calc(100vw - 24px))',height:'min(760px,calc(100dvh - 90px))',background:'white',border:'1px solid #c1d8d4',borderRadius:'16px',boxShadow:'0 12px 54px #143b3c38',zIndex:'2147483000'});
  function show(open) {
    if (open && !frame.hasAttribute('src')) frame.src = base.href;
    frame.hidden = !open;
    label.textContent = open ? '收起助手' : 'MoMA 接入助手';
    button.setAttribute('aria-expanded', String(open));
  }
  let seen = false;
  function remember() {
    seen = true;
    try { localStorage.setItem(preference, '1'); } catch {}
  }
  try { seen = localStorage.getItem(preference) === '1'; } catch {}
  button.onclick = () => { remember(); show(frame.hidden); };
  window.addEventListener('moma:connection-verified', () => {
    if (!seen) { remember(); show(true); }
  });
  show(false);
  document.body.append(frame, button);
})();
