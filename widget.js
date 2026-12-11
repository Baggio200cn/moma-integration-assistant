(() => {
  const base = new URL('.', document.currentScript.src);
  const button = document.createElement('button');
  const label = document.createElement('span');
  const logo = document.createElement('img');
  logo.src = new URL('assistant-logo.png', base).href;
  logo.alt = '';
  logo.width = logo.height = 36;
  label.textContent = 'MoMA 接入助手';
  button.type = 'button';
  button.append(logo, label);
  button.setAttribute('aria-expanded', 'false');
  Object.assign(button.style, {position:'fixed', right:'12px', bottom:'12px', zIndex:'9999', display:'flex', alignItems:'center', background:'white', borderRadius:'24px', padding:'3px 14px 3px 5px'});
  const frame = document.createElement('iframe');
  frame.title = label.textContent;
  frame.hidden = true;
  frame.src = base.href;
  Object.assign(frame.style, {position:'fixed', right:'12px', bottom:'66px', width:'min(480px,95vw)', height:'70vh', background:'white', zIndex:'9999'});
  button.onclick = () => {
    frame.hidden = !frame.hidden;
    button.setAttribute('aria-expanded', String(!frame.hidden));
    label.textContent = frame.hidden ? 'MoMA 接入助手' : '收起助手';
  };
  document.body.append(frame, button);
})();
