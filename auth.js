(() => {
  const account = $('#account'), dialog = $('dialog'), view = $('#view')
  const {url, publishableKey} = window.ambrelConfig || {}
  let auth, user, busy = false
  if (url && publishableKey?.startsWith('sb_publishable_')) {
    try {
      if (new URL(url).protocol === 'https:') {
        auth = window.supabase.createClient(url, publishableKey).auth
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

  function form(signup) {
    const title = signup ? 'Create account' : 'Sign in'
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
    $('#switch').onclick = () => form(!signup)
    const fields = $('#credentials')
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
      const credentials = {email:email.value.trim(),password:password.value}
      run(async () => {
        const options = /^https?:$/.test(location.protocol) ? {emailRedirectTo:location.origin+location.pathname} : {}
        const {data,error} = signup
          ? await auth.signUp({...credentials,options})
          : await auth.signInWithPassword(credentials)
        if (error) throw error
        if (!data.session) {
          show('Check your email','<p>If your email is eligible, follow the confirmation link in your inbox. Then sign in to continue.</p><button class="primary" id="login">Sign in</button>')
          $('#login').onclick = () => form(false)
        } else profile()
      })
    }
  }

  function profile() {
    show('Your account',`<div class="identity"></div><p>Your simulation is saved separately on this browser. Sign out to return to guest mode.</p>
      <div class="controls"><button id="logout" class="secondary">Sign out</button>
      <button class="primary" data-action="board">Dashboard →</button></div>`)
    $('.identity').textContent = user?.email || 'Signed in'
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
        invalid_credentials:'Check your email and password.',
        email_not_confirmed:'Confirm your email before signing in.',
        weak_password:'Choose a longer password with letters, numbers and symbols.',
        signup_disabled:'Registration is currently unavailable.',
        email_address_invalid:'Enter a valid email address.',
        user_already_exists:'Try signing in with this email.'
      }
      status(error.status===429?'Too many attempts. Please wait before trying again.':
        messages[error.code] || 'Unable to complete the request. Check your connection and try again.')
    } finally {
      buttons.forEach(el=>el.disabled=false)
      busy=false
    }
  }

  account.onclick = () => user ? profile() : form(true)
  dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault()})
  dialog.addEventListener('close',()=>{if(!dialog.open && $('.auth'))view.replaceChildren()})
  auth?.onAuthStateChange((event,session)=>{
    const changed = user?.id !== session?.user?.id
    user = session?.user
    account.textContent = user ? 'Account' : 'Sign up'
    window.dispatchEvent(new CustomEvent('ambrel-user',{detail:user?.id}))
    if (changed && !busy && $('.auth') && dialog.open) {
      if (user) profile()
      else form(false)
    }
  })
})()

