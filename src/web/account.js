import {initials,walletPreview} from './profile.js';
import {icon} from './icons.js';
import {startCloud,hasGuest,importGuest,resolveConflict} from './cloud.js';

function add(parent,tag,cls='',text=''){
  const item=document.createElement(tag);
  item.className=cls;
  item.textContent=text;
  parent.append(item);
  return item;
}
function action(parent,cls,text,fn){
  const b=add(parent,'button',cls,text);
  b.type='button';
  b.onclick=fn;
  return b;
}
async function request(path,method='GET',data,id){
  const headers={};
  if(id)headers['X-TapeMind-User']=id;
  if(data)headers['Content-Type']='application/json';
  const r=await fetch('/api/'+path,{method,headers,body:JSON.stringify(data),cache:'no-store',
    mode:'same-origin',credentials:'same-origin',redirect:'error',signal:AbortSignal.timeout(12000)});
  if(!r.ok){
    const body=await r.json().catch(()=>null);
    throw Object.assign(Error('account'),{status:r.status,reason:body?.error,nextChangeAt:body?.nextChangeAt});
  }
  return r.status===204?{}:r.json();
}
function googleMark(){
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  for(const [color,d] of [
    ['4285F4','M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.57c2.09-1.92 3.27-4.75 3.27-8.09z'],
    ['34A853','M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.76c-.98.66-2.22 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z'],
    ['FBBC05','M5.84 14.1a6.64 6.64 0 0 1 0-4.2V7.05H2.18a11 11 0 0 0 0 9.9z'],
    ['EA4335','M12 5.36c1.62 0 3.06.56 4.2 1.64l3.15-3.15A10.57 10.57 0 0 0 12 1a11 11 0 0 0-9.82 6.05L5.84 9.9C6.71 7.29 9.14 5.36 12 5.36z']
  ]){
    const path=document.createElementNS(ns,'path');
    path.setAttribute('fill','#'+color);path.setAttribute('d',d);svg.append(path);
  }
  return svg;
}

export function mountAccount(bar,t){
  const login=t('Sign in','登录','সাইন ইন');
  const profile=t('My profile','个人资料','আমার প্রোফাইল');
  const trigger=action(bar,'tm-account','',open);
  bar.insertBefore(trigger,trigger.previousElementSibling);
  trigger.setAttribute('aria-haspopup','dialog');
  const dialog=add(document.body,'dialog','tm-account-dialog');
  dialog.setAttribute('aria-labelledby','account-title');
  let user,cleanup,unsubscribe,cloudState,updateStatus,version=0;
  const conflict=t('This sign-in method already belongs to another account. Nothing was merged.','此登录方式已绑定其他账户，未合并任何数据。','এই পদ্ধতি ইতিমধ্যে অন্য অ্যাকাউন্টে যুক্ত। কোনো তথ্য একত্র করা হয়নি।');
  const reauth=t('Sign out and sign back in before linking a new login method.','请先退出并重新登录，再绑定新的登录方式。','নতুন পদ্ধতি যুক্ত করার আগে সাইন আউট করে আবার সাইন ইন করুন।');
  const failed=t('Sign-in did not finish. Try again.','登录未完成，请重试。','সাইন ইন সম্পূর্ণ হয়নি। আবার চেষ্টা করুন।');
  const offline=t('Account service unavailable. Try again or continue as a guest.','账户服务暂不可用。请重试或以访客身份继续。','অ্যাকাউন্ট সেবা এখন পাওয়া যাচ্ছে না। আবার চেষ্টা করুন বা অতিথি হিসেবে চালিয়ে যান।');
  const labels={
    loading:t('Opening your workspace…','正在打开工作区…','কর্মস্থান খোলা হচ্ছে…'),
    saved:t('Projects saved','项目已保存','প্রকল্প সংরক্ষিত'),
    empty:t('Cloud autosave is on','云端自动保存已开启','ক্লাউডে স্বয়ংক্রিয় সংরক্ষণ চালু'),
    saving:t('Saving to cloud…','正在保存到云端…','ক্লাউডে সংরক্ষণ চলছে…'),
    offline:t('Cloud sync interrupted','云同步中断','ক্লাউড সংযোগ বিচ্ছিন্ন'),
    conflict:t('Another device made changes','另一台设备已修改','অন্য ডিভাইসে পরিবর্তন হয়েছে')
  };
  const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('tm.account'):null;
  if(channel)channel.onmessage=()=>location.reload();
  function drawTrigger(){
    trigger.replaceChildren(icon('account'));
    add(trigger,'span','',user?profile:login);
    trigger.setAttribute('aria-label',user?profile:login);
    trigger.title=user?labels[cloudState]||profile:login;
    trigger.dataset.state=user?cloudState:'guest';
  }
  function clear(){
    version++;unsubscribe?.();unsubscribe=null;updateStatus=null;
    dialog.replaceChildren();
  }
  dialog.onclose=clear;
  dialog.oncancel=clear;
  dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
  function frame(title,sub,back=false){
    clear();
    const main=add(dialog,'div','ac-main');
    const close=action(main,'ac-close','',()=>dialog.close());
    close.append(icon('close'));close.ariaLabel=t('Close','关闭','বন্ধ করুন');
    if(back){
      const b=action(main,'ac-close ac-back','',()=>user?showProfile():signin());
      b.append(icon('back'));b.ariaLabel=t('Back','返回','পিছনে');
    }
    const brand=add(main,'div','ac-brand');
    if(user&&!back){
      main.classList.add('ac-profile');
      brand.className='ac-avatar';
      brand.setAttribute('aria-hidden','true');
      brand.textContent=initials(user.googleName,user.email);
    }else{
      const logo=add(brand,'img');logo.src='/src/web/mark.svg';logo.alt='';
    }
    add(main,'h2','',title).id='account-title';
    if(sub)add(main,'p','ac-sub',sub);
    const content=add(main,'div','ac-content');
    const message=add(main,'p','ac-message');
    message.setAttribute('role','status');
    return {main,content,message};
  }
  function provider(root,label,mark,fn){
    const b=action(root,'ac-option','',fn);
    b.append(mark);add(b,'span','',label);b.append(icon('next'));
    return b;
  }
  function startLogin(path){
    try{sessionStorage.setItem('tm.loginLocale',document.documentElement.dataset.locale)}catch{}
    location.assign(path);
  }
  function signin(error=''){
    const {main,content,message}=frame(t('Sign in to TapeMind','登录 TapeMind','TapeMind-এ সাইন ইন করুন'),
      t('Save your circuits and pick up where you left off on any device.','保存你的电路，在任何设备上继续设计。','সার্কিট সংরক্ষণ করুন এবং যেকোনো ডিভাইস থেকে কাজ চালিয়ে যান।'));
    provider(content,t('Continue with Google','使用 Google 继续','Google দিয়ে চালিয়ে যান'),googleMark(),async()=>{
      try{
        const s=await request('auth/session');
        if(s.user)return location.reload();
        if(!s.googleConfigured){
          message.textContent=t('Google sign-in is not configured yet. Try guest mode.','尚未配置 Google 登录。请使用访客模式。','Google সাইন ইন এখনও চালু হয়নি। অতিথি মোড ব্যবহার করুন।');
          return;
        }
        if(message.isConnected)startLogin('/api/auth/google');
      }catch{message.textContent=offline}
    });
    if(walletPreview)provider(content,t('Continue with wallet','使用钱包继续','ওয়ালেট দিয়ে চালিয়ে যান'),icon('wallet'),wallet);
    add(content,'div','ac-or',t('or','或','অথবা'));
    action(content,'ac-guest',t('Continue as guest','以访客身份继续','অতিথি হিসেবে চালিয়ে যান'),()=>dialog.close());
    add(main,'p','ac-note',t('Guest projects stay in this browser.','访客项目仅保存在此浏览器中。','অতিথির প্রকল্প এই ব্রাউজারেই থাকে।')).prepend(icon('lock'));
    message.textContent=error;
  }
  async function wallet(){
    if(!walletPreview)return;
    const linkId=user?.id;
    const heading=linkId?t('Link a wallet','绑定钱包','ওয়ালেট যুক্ত করুন'):t('Choose a wallet','选择钱包','ওয়ালেট বাছুন');
    const {content,message}=frame(heading,linkId?
      t('Signing lets this wallet open your current profile and cloud projects.','签名后，此钱包即可访问当前个人资料和云端项目。','স্বাক্ষর করলে এই ওয়ালেট দিয়ে বর্তমান প্রোফাইল ও প্রকল্প খোলা যাবে।'):
      t('Sign one message to prove ownership. No transaction, payment or gas fee.','签署一条消息以验证所有权。无需交易、付款或网络费。','মালিকানা প্রমাণে একটি বার্তায় স্বাক্ষর করুন। লেনদেন, অর্থপ্রদান বা গ্যাস ফি নেই।'),true);
    const v=version;
    const list=add(content,'div','ac-list');
    const controller=new AbortController();
    const {signal}=controller;
    let busy=false,stop;
    unsubscribe=()=>{controller.abort();stop?.()};
    const qr=action(content,'ac-option ac-qr','WalletConnect QR',()=>authenticate());
    const canvas=add(content,'canvas','ac-code');
    canvas.hidden=true;
    canvas.ariaLabel='WalletConnect QR';
    add(content,'p','ac-note',t('Check the domain. If you see a site warning, do not connect or sign.','请核对域名。如看到网站警告，请勿连接或签名。','ডোমেন মিলিয়ে নিন। সাইটের সতর্কতা দেখলে সংযোগ বা স্বাক্ষর করবেন না।'));
    async function authenticate(injected){
      if(busy)return;
      busy=true;
      let connection;
      content.querySelectorAll('button').forEach(b=>b.disabled=true);
      try{
        const {signInWallet}=await import('./account-wallet.js');
        signal.throwIfAborted();
        if(!injected){
          message.textContent=t('Connecting to WalletConnect…','正在连接 WalletConnect…','WalletConnect সংযোগ হচ্ছে…');
          const {walletConnectProjectId}=await request('auth/session');
          if(!walletConnectProjectId){
            message.textContent=t('WalletConnect is not configured yet. Try your wallet’s browser.','尚未配置 WalletConnect，请使用钱包内置浏览器。','WalletConnect এখনও চালু হয়নি। ওয়ালেটের ব্রাউজার ব্যবহার করুন।');
            return;
          }
          const {connectQR}=await import('./account-qr.js');
          signal.throwIfAborted();
          canvas.hidden=false;
          message.textContent=t('Scan with your wallet and approve the connection.','请使用钱包扫码并批准连接。','ওয়ালেট দিয়ে স্ক্যান করে সংযোগ অনুমোদন করুন।');
          connection=await connectQR(walletConnectProjectId,canvas,signal);
        }
        signal.throwIfAborted();
        message.textContent=t('Check the message in your wallet.','请在钱包中核对消息。','ওয়ালেটে বার্তাটি যাচাই করুন।');
        await signInWallet(injected||connection.provider,linkId,signal);
        await connection?.disconnect();
        channel?.postMessage('change');
        startLogin('?account=profile'+location.hash);
      }catch(e){
        message.textContent=e.status===409?conflict:e.status===401&&linkId?reauth:
          e.code===4001?t('Sign-in canceled.','已取消登录。','সাইন ইন বাতিল হয়েছে।'):failed;
      }finally{
        busy=false;
        canvas.hidden=true;
        await connection?.disconnect();
        content.querySelectorAll('button').forEach(b=>b.disabled=false);
      }
    }
    try{
      const {discoverWallets}=await import('./account-wallet.js');
      if(v!==version)return;
      stop=discoverWallets(items=>{
        if(busy)return;
        list.replaceChildren();
        if(!items.length)add(list,'p','ac-empty',t('No wallet detected. Use a wallet browser or scan a QR code with another device.','未检测到钱包。请使用钱包浏览器或另一台设备扫码。','ওয়ালেট পাওয়া যায়নি। ওয়ালেট ব্রাউজার ব্যবহার করুন বা অন্য ডিভাইস দিয়ে স্ক্যান করুন।'));
        for(const item of items)provider(list,item.name==='Browser wallet'?t('Browser wallet','浏览器钱包','ব্রাউজারের ওয়ালেট'):item.name,icon('wallet'),()=>authenticate(item.provider));
      });
    }catch{message.textContent=offline}
  }
  async function showProfile(error=''){
    const {main,content,message}=frame(user.googleName||profile,'');
    message.textContent=error;
    if(user.email){
      const sub=add(main,'p','ac-sub',user.email);
      sub.dir='auto';
      main.insertBefore(sub,content);
    }
    const inputBlock=add(content,'div','ac-username');
    const label=add(inputBlock,'label','',t('Username','用户名','ব্যবহারকারীর নাম'));
    label.htmlFor='ac-username';
    const optional=add(label,'span','',t('Optional','选填','ঐচ্ছিক'));
    const row=add(inputBlock,'div','ac-row');
    const field=add(row,'div','ac-field');
    add(field,'span','','@').ariaHidden='true';
    const input=add(field,'input');
    input.id='ac-username';
    input.setAttribute('aria-describedby','ac-hint');
    input.autocomplete='off';
    input.autocapitalize='none';
    input.spellcheck=false;
    input.dir='ltr';
    input.placeholder=t('your_name','用户名','আপনার নাম');
    const hint=add(inputBlock,'p','ac-hint');
    hint.id='ac-hint';
    hint.setAttribute('role','status');
    const guidance=t('3–20 letters (a–z), digits or underscores. One change every 30 days.',
      '使用 3–20 个英文字母 (a–z)、数字或下划线。每 30 天可修改一次。',
      '৩–২০টি ইংরেজি অক্ষর (a–z), সংখ্যা বা আন্ডারস্কোর। ৩০ দিনে একবার বদলানো যাবে।');
    const errors={
      invalid:t('Use 3–20 characters from a–z, 0–9 and _.','请输入 3–20 个字符，仅限 a–z、0–9 和 _。','৩–২০টি অক্ষর দিন। শুধু a–z, 0–9 ও _ ব্যবহার করুন।'),
      reserved:t('That username is reserved.','该用户名已保留。','এই নামটি সংরক্ষিত।'),
      taken:t('That username is taken. Try another.','该用户名已被使用，请换一个。','নামটি ব্যবহৃত হচ্ছে। অন্য নাম বাছুন।'),
      conflict:t('Your username changed. Reopen your profile.','用户名已更改，请重新打开个人资料。','নাম বদলেছে। প্রোফাইল আবার খুলুন।')
    };
    let current='';
    function display(data){
      current=data.username;
      input.value=current;
      input.readOnly=data.nextChangeAt>Date.now();
      input.disabled=false;
      optional.hidden=!!current;
      save.disabled=true;
      save.hidden=input.readOnly;
      hint.classList.remove('ac-error');
      if(input.readOnly){
        const date=new Date(data.nextChangeAt).toLocaleString(document.documentElement.lang,{dateStyle:'medium',timeStyle:'short'});
        hint.textContent=t('You can change it on '+date,'可于 '+date+' 修改',date+' থেকে বদলাতে পারবেন।');
      }else hint.textContent=guidance;
    }
    const save=action(row,'ac-save',t('Save','保存','সংরক্ষণ'),async()=>{
      if(save.disabled||input.readOnly)return;
      if(!/^[a-zA-Z0-9_]{3,20}$/.test(input.value)){
        hint.textContent=errors.invalid;
        hint.classList.add('ac-error');
        input.focus();
        return;
      }
      input.disabled=save.disabled=true;
      try{
        const result=await request('account/profile','PUT',{username:input.value.toLowerCase()},user.id);
        display(result.profile);
      }catch(e){
        if(e.reason==='cooldown'){
          try{display((await request('account/profile','GET',undefined,user.id)).profile);return}catch{}
        }
        input.disabled=save.disabled=false;
        hint.classList.add('ac-error');
        hint.textContent=errors[e.reason]||t('Could not save. Please retry.','保存失败，请重试。','সংরক্ষণ হয়নি। আবার চেষ্টা করুন।');
      }
    });
    input.disabled=save.disabled=true;
    input.oninput=()=>{
      save.disabled=!input.value||input.value===current;
      hint.classList.remove('ac-error');
      hint.textContent=guidance;
    };
    input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)save.click()};
    if(walletPreview){
      const section=add(content,'div','ac-wallet');
      add(section,'h3','',t('Wallet','钱包','ওয়ালেট'));
      if(user.address&&user.email){
        const address=add(section,'div','ac-address',user.address.slice(0,8)+'…'+user.address.slice(-6));
        address.prepend(icon('wallet'));
        address.title=user.address;
      }else if(user.email){
        action(section,'ac-option ac-link-wallet',t('Link a wallet','绑定钱包','ওয়ালেট যুক্ত করুন'),wallet).prepend(icon('wallet'));
      }else{
        action(section,'ac-option ac-link-google',t('Link Google account','绑定 Google 账户','Google অ্যাকাউন্ট যুক্ত করুন'),async e=>{
          const button=e.currentTarget;
          button.disabled=true;
          try{
            const {url}=await request('auth/link-google','POST',{},user.id);
            const dest=new URL(url);
            if(dest.origin!=='https://accounts.google.com')throw Error('oauth');
            if(button.isConnected)startLogin(dest.href);
          }catch(e){
            button.disabled=false;
            message.textContent=e.status===401?reauth:e.status===409?conflict:t('Google linking is unavailable. Please try again later.','暂时无法绑定 Google，请稍后重试。','Google সংযোগ এখন পাওয়া যাচ্ছে না। পরে চেষ্টা করুন।');
          }
        }).prepend(googleMark());
      }
      if(user.address&&!user.email)add(section,'p','ac-sub',user.address.slice(0,8)+'…'+user.address.slice(-6));
    }
    const cloud=add(content,'div','ac-sync');
    const choices=add(content,'div','ac-list');
    const transfer=action(content,'ac-link',t('Import guest projects from this browser','导入此浏览器中的访客项目','এই ব্রাউজার থেকে অতিথির প্রকল্প আনুন'),async()=>{
      try{
        const n=await importGuest();
        message.textContent=t('Projects copied','已复制项目','কপি করা প্রকল্প')+' · '+n;
      }catch{message.textContent=t('Import failed. Check your connection and project limit.','导入失败，请检查连接和项目数量限制。','সংযোগ ও প্রকল্পের সীমা পরীক্ষা করুন।')}
    });
    transfer.hidden=!hasGuest();
    updateStatus=()=>{
      cloud.replaceChildren(icon('cloud'),labels[cloudState]||labels.loading);
      cloud.setAttribute('role','status');
      transfer.disabled=!['saved','empty'].includes(cloudState);
      choices.replaceChildren();
      if(cloudState==='conflict'){
        add(choices,'p','ac-note',t('Choose which workspace to keep. This replaces the other version.','请选择要保留的工作区。另一版本将被替换。','কোন সংস্করণ রাখবেন বাছুন। অন্যটি প্রতিস্থাপিত হবে।'));
        for(const [key,label] of [['cloud',t('Keep cloud version','保留云端版本','ক্লাউডের সংস্করণ রাখুন')],['local',t('Keep this device’s version','保留本机版本','এই ডিভাইসের সংস্করণ রাখুন')]]){
          action(choices,'ac-option',label,()=>resolveConflict(key));
        }
      }
    };
    updateStatus();
    action(main,'ac-link ac-logout',t('Sign out','退出登录','সাইন আউট'),async e=>{
      e.currentTarget.disabled=true;
      try{
        await request('auth/logout','POST',{});
        cleanup?.();
        channel?.postMessage('change');
        location.reload();
      }catch{
        main.querySelector('.ac-logout').disabled=false;
        message.textContent=t('Still signed in. Reconnect and try again.','仍处于登录状态。请重新连接后再试。','সাইন আউট হয়নি। সংযোগ দিয়ে আবার চেষ্টা করুন।');
      }
    });
    try{
      const {profile}=await request('account/profile','GET',undefined,user.id);
      display(profile);
    }catch{message.textContent=t('Profile unavailable. Close and retry.','无法读取资料，请关闭后重试。','প্রোফাইল পাওয়া যায়নি। আবার চেষ্টা করুন।')}
  }
  function open(error){
    if(user)showProfile(typeof error==='string'?error:'');
    else signin(typeof error==='string'?error:'');
    if(!dialog.open)dialog.showModal();
  }
  drawTrigger();
  const url=new URL(location.href);
  const callback=url.searchParams.get('account');
  if(callback){
    url.searchParams.delete('account');
    history.replaceState(null,'',url);
  }
  request('auth/session').then(session=>{
    user=session.user;
    if(user){
      cleanup=startCloud(user,state=>{
        cloudState=state;
        drawTrigger();
        updateStatus?.();
      });
      if(callback==='profile')channel?.postMessage('change');
      if(callback||dialog.open)open(callback==='conflict'?conflict:callback==='error'?failed:'');
    }else if(callback)open(t('Sign-in did not finish. Try again.','登录未完成，请重试。','সাইন ইন সম্পূর্ণ হয়নি। আবার চেষ্টা করুন।'));
  }).catch(()=>{if(callback)open(offline)});
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
}
