(() => {
  const account = $('#account'), dialog = $('dialog'), view = $('#view')
  const {url, publishableKey} = window.ambrelConfig || {}
  let auth, user, busy = false
  if (url && publishableKey?.startsWith('sb_publishable_')) {
    try {
      if (new URL(url).protocol === 'https:') {
        window.ambrelClient = window.supabase.createClient(url, publishableKey)
        auth = window.ambrelClient.auth
      }
    } catch { /* The form explains how to configure the client. */ }
  }

  function show(title, body) {
    view.innerHTML = `<div class="auth"><div class="kicker">Ambrel Grid</div>
      <h2 tabindex="-1" id="modal-title">${title}</h2>${body}
      <div role="status" aria-live="polite"></div></div>`
    if (!dialog.open) dialog.showModal()
    dialog.scrollTop = 0
    $('#modal-title').focus({preventScroll:true})
  }

  const rules = [
    ['12+ characters', value => Array.from(value).length >= 12],
    ['Uppercase letter', value => /\p{Lu}/u.test(value)],
    ['Lowercase letter', value => /\p{Ll}/u.test(value)],
    ['Number', value => /\p{Nd}/u.test(value)],
    ['Special character', value => /[\p{P}\p{S}]/u.test(value)]
  ]

  function checkPassword(value) {
    const items = $('#password-rules').children
    let passed = 0
    rules.forEach(([,test], i) => {
      const ok = test(value)
      items[i].classList.toggle('met',ok)
      if (ok) passed++
    })
    $('#password-progress').textContent = passed+' of '+rules.length+' requirements met'
    return passed === rules.length
  }

  function form(signup,reset=false) {
    const title = reset ? 'Set new password' : signup ? 'Create account' : 'Sign in'
    show(title, `<form id="credentials">
      <fieldset ${auth?'':'disabled'}>
        <label>Email address<input name="email" type="email" required autocomplete="email" placeholder="you@example.com"></label>
        <label>Password<input name="password" type="password" required autocomplete="${signup?'new':'current'}-password" ${signup?'aria-describedby="password-rules password-progress"':''}></label>
        ${signup?'<div id="password-progress" aria-live="polite"></div><ul id="password-rules">'+rules.map(([label])=>'<li>'+label+'</li>').join('')+'</ul>':''}
        ${signup?'<label>Confirm password<input type="password" name="confirm" required autocomplete="new-password"></label>':''}
        <button class="primary">${title} →</button>
      </fieldset>
    </form>
    <p>${signup?'Already have an account?':'New to Ambrel Grid?'} <button id="switch">${signup?'Sign in':'Sign up'}</button></p>`)
    if (!auth) status('Accounts are unavailable until Supabase is connected. You can still use the simulator as a guest.')
    if(reset){
      $('#credentials input[name=email]').closest('label').remove()
      $('#switch').closest('p').remove()
    }else $('#switch').onclick = () => form(!signup)
    const fields = $('#credentials')
    if(!signup && auth){
      fields.insertAdjacentHTML('afterend','<button id="forgot">Forgot password?</button>')
      $('#forgot').onclick=()=>{
        const email=fields.elements.email
        if(!email.reportValidity())return
        run(async()=>{
          const {error}=await auth.resetPasswordForEmail(email.value.trim(),{redirectTo:redirect()})
          if(error)throw error
          status('If this address is registered, check your inbox for a password reset link.')
        })
      }
    }
    if (signup) {
      checkPassword('')
      fields.oninput = () => {
        checkPassword(fields.elements.password.value)
        status('')
      }
    }
    fields.onsubmit = event => {
      event.preventDefault()
      const {email,password,confirm} = fields.elements
      if (signup && !checkPassword(password.value)) {
        status('Meet all password requirements to continue.')
        password.focus()
        return
      }
      if (signup && password.value !== confirm.value) {
        status('Passwords do not match.')
        confirm.focus()
        return
      }
      if(reset){
        run(async()=>{
          const {error}=await auth.updateUser({password:password.value})
          if(error)throw error
          profile()
          status('Password updated.')
        })
        return
      }
      const credentials = {email:email.value.trim(),password:password.value}
      run(async () => {
        const options = {emailRedirectTo:redirect()}
        const {data,error} = signup
          ? await auth.signUp({...credentials,options})
          : await auth.signInWithPassword(credentials)
        if (error) throw error
        if (!data.session) {
          show('Check your email','<p>If your email is eligible, follow the confirmation link in your inbox. Then sign in to continue.</p><button class="primary" id="login">Sign in</button>')
          $('#login').onclick = () => form(false)
        } else {dialog.close();window.openStudio()}
      })
    }
  }

  function redirect(){
    return location.protocol==='https:' ? location.origin+'/' : 'https://saas-virid-two-58.vercel.app/'
  }
  function profile() {
    show('Your account',`<div class="identity"></div><p>Your simulation is saved separately on this browser. Sign out to return to guest mode.</p>
      <div class="controls"><button id="logout" class="secondary">Sign out</button>
      <button class="primary" data-action="board">Dashboard →</button></div>`)
    $('.identity').textContent = user?.email || 'Signed in'
    $('.auth p').textContent='Your workspace syncs with Supabase. Sign out to return to guest mode.'
    const dashboard=$('.auth [data-action]')
    dashboard.removeAttribute('data-action')
    dashboard.onclick=()=>{dialog.close();window.openStudio()}
    $('#logout').onclick = () => run(async () => {
      const {error} = await auth.signOut({scope:'local'})
      if(error) throw error
      dialog.close()
    })
  }

  function status(text) {
    const output = $('.auth [role="status"]')
    if(output) output.textContent = text
  }

  async function run(task) {
    if (busy || !auth) return
    busy = true
    const buttons = dialog.querySelectorAll('button,fieldset')
    buttons.forEach(el=>el.disabled=true)
    status('Please wait…')
    try { await task() }
    catch (error) {
      const messages = {
        over_email_send_rate_limit:'We’ve reached the email sending limit. No confirmation email was sent. Please try signing up again in about an hour.',
        invalid_credentials:'Check your email and password.',
        email_not_confirmed:'Confirm your email before signing in.',
        weak_password:'Choose a longer password with letters, numbers and symbols.',
        signup_disabled:'Registration is currently unavailable.',
        email_address_invalid:'Enter a valid email address.',
        user_already_exists:'Try signing in with this email.'
      }
      status(messages[error.code] || (error.status===429
        ? 'Too many attempts. Please wait before trying again.'
        : 'Unable to complete the request. Check your connection and try again.'))
    } finally {
      buttons.forEach(el=>el.disabled=false)
      busy=false
    }
  }

  account.onclick = () => user ? profile() : form(true)
  dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault()})
  dialog.addEventListener('close',()=>{if(!dialog.open && $('.auth'))view.replaceChildren()})
  const callback=new URLSearchParams(location.hash.slice(1))
  let recovery=callback.get('type')==='recovery'
  if(callback.has('error_description')){
    form(false)
    status('This link is invalid or expired. Request a new link.')
  }
  auth?.onAuthStateChange((event,session)=>{
    const changed = user?.id !== session?.user?.id
    user = session?.user
    window.ambrelEmail=user?.email||''
    account.textContent = user ? 'Account' : 'Sign up'
    window.dispatchEvent(new CustomEvent('ambrel-user',{detail:user?.id}))
    if(user && (event==='PASSWORD_RECOVERY'||recovery)){
      recovery=false
      form(true,true)
      return
    }
    if(user&&event==='INITIAL_SESSION'&&!dialog.open)window.openStudio()
    if(event==='INITIAL_SESSION'&&!dialog.open)window.dispatchEvent(new Event('ambrel-ready'))
    if (changed && !busy && $('.auth') && dialog.open) {
      if (user) profile()
      else form(false)
    }
  })
})()

