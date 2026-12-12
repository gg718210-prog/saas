let ru=false
try{ru=localStorage.getItem('ambrel-lang')==='ru'}catch{}
window.ru=ru
window.switchLanguage=()=>{
 try{localStorage.setItem('ambrel-lang',ru?'en':'ru')}catch{}
 location.reload()
}
document.querySelector('.locale').onclick=switchLanguage
if(ru){
 document.documentElement.lang='ru'
 document.querySelector('.locale').textContent='EN'
 const dictionary=new Map(`Product|Продукт
Features|Функции
Solutions|Решения
Pricing|Тарифы
Sign up|Регистрация
Get started|Начать
Request demo|Демо
Grid Intelligence|Умные сети
Next-Generation|Энергосети
Energy Networks|нового поколения
A resilient platform for storage, routing and load balancing in real time. Plan, monitor and scale clean power without limits.|Управляйте запасами энергии и распределяйте нагрузку в реальном времени. Планируйте развитие сети и следите за выработкой.
About the platform|О платформе
One Platform.|Одна платформа.
Endless Energy Possibilities.|Вся энергия под контролем.
We unify generation, storage and demand into a single solution — so you can focus on growth, not maintaining the grid.|Генерация, хранение и спрос собраны в одном месте. Следите за балансом и выбирайте, как развивать сеть.
The Solution|Решение
The Future of Clean Power|Будущее чистой энергии
Starts Here|начинается здесь
Dashboard|Кабинет
Generation|Генерация
Storage|Хранение
Transmission|Передача
Settings|Настройки
Operations|В работе
Tools +|Функции +
Total Output|Выработка
Stored|Запас
Peak Load|Пиковая нагрузка
Credits|Баллы
Upcoming Payout|Выплата
Request Payment →|Запросить →
View receipt →|Квитанция →
Output|Выработка
Latest News|Новости
New wind capacity comes online in the northern region|Запущена новая ветростанция в северном регионе
Battery reserves cover the evening demand peak|Аккумуляторы покрыли вечерний пик спроса
Renewable Opportunities|Новые мощности
Wind Park|Ветропарк
Solar Park|Солнечный парк
Hydro Unit|ГЭС
Battery Hub|Накопитель
Wind|Ветер
Solar|Солнце
Hydro|Вода
Grid simulator|Симулятор сети
Build your grid|Создайте сеть
New capacity|Новая мощность
Create simulation|Создать модель
Choose a source and adjust its capacity to see five days of projected output.|Выберите источник и его мощность для прогноза на пять дней.
5-day output|Выработка за 5 дней
Estimated payout|Ожидаемая выплата
Energy in reserve|Запас энергии
Peak demand|Пиковый спрос
Reserve target|Уровень заряда
Demand vs. baseline|Спрос к базовому уровню
Apply changes|Применить
Storing more energy leaves less available for sale.|При росте запасов снижается объём продаж.
Adjust demand to see how much energy remains for sale.|Измените спрос, чтобы оценить доступный для продажи объём.
Generate power|Выработка
Store energy|Запас энергии
Balance demand|Баланс спроса
Choose a source to see how weather changes production over five days.|Выберите источник для расчёта выработки за пять дней.
Set the share of battery capacity you want to keep in reserve.|Укажите долю ёмкости для резерва.
Adjust demand to see how consumption affects the estimated payout.|Измените спрос и проверьте, как меняется выплата.
Demand|Спрос
Back|Назад
Next →|Далее →
Apply to dashboard|Применить
Explore the grid|Возможности сети
Plan generation|План генерации
Manage battery reserves|Управление запасами
Balance demand|Баланс спроса
Simulation settings|Настройки модели
Estimate pricing|Расчёт цены
Network overview|Обзор сети
Dashboard →|Кабинет →
Export CSV|Скачать CSV
Pricing simulator|Расчёт цены
Estimate your plan|Стоимость тарифа
Monthly|За месяц
Annual −20%|За год −20%
Managed capacity|Мощность
Estimated subscription|Стоимость подписки
Per month|В месяц
Per year · 20% off|В год · скидка 20%
Illustrative pricing|Пример цены
$49 per month plus $2 per managed MW. This estimate does not start a subscription.|49 $ в месяц и 2 $ за каждый МВт. Подписка при расчёте не оформляется.
Try this capacity →|Проверить мощность →
Your simulation|Ваша модель
Changes are stored in this browser when local storage is available. Export your five-day forecast or restore the original network.|Скачайте пятидневный прогноз или восстановите исходную сеть.
Reset…|Сбросить…
Reset simulation?|Сбросить модель?
This removes your local changes and the simulated payment receipt.|Изменения и демо-квитанция будут удалены.
Cancel|Отмена
Reset simulation|Сбросить
Simulation only|Демонстрация
Request payment|Запрос выплаты
Payment receipt|Квитанция
No funds were transferred.|Деньги не переводились.
Export report|Скачать отчёт
No surplus available|Нет доступного остатка
Connect to grid|Подключить
Disconnect|Отключить
Battery capacity|Ёмкость батарей
Account|Аккаунт
Create account|Создать аккаунт
Create account →|Зарегистрироваться →
Sign in|Войти
Sign in →|Войти →
Email address|Электронная почта
Password|Пароль
Confirm password|Повторите пароль
Already have an account?|Уже есть аккаунт?
New to Ambrel Grid?|Впервые в Ambrel Grid?
Forgot password?|Забыли пароль?
Set new password|Новый пароль
Set new password →|Сохранить пароль →
Password updated.|Пароль изменён.
Check your email|Проверьте почту
If your email is eligible, follow the confirmation link in your inbox. Then sign in to continue.|Откройте ссылку из письма подтверждения, затем войдите.
If this address is registered, check your inbox for a password reset link.|Если адрес зарегистрирован, на него придёт ссылка для сброса пароля.
This link is invalid or expired. Request a new link.|Ссылка недействительна или устарела. Запросите новую.
Your account|Ваш аккаунт
Your workspace syncs with Supabase. Sign out to return to guest mode.|Кабинет синхронизируется с Supabase. Выйдите, чтобы вернуться в гостевой режим.
Sign out|Выйти
12+ characters|От 12 символов
Uppercase letter|Заглавная буква
Lowercase letter|Строчная буква
Number|Цифра
Special character|Спецсимвол
Passwords do not match.|Пароли не совпадают.
Meet all password requirements to continue.|Выполните все требования к паролю.
Please wait…|Подождите…
Check your email and password.|Проверьте почту и пароль.
Confirm your email before signing in.|Подтвердите почту перед входом.
We’ve reached the email sending limit. No confirmation email was sent. Please try signing up again in about an hour.|Лимит писем исчерпан. Письмо не отправлено. Повторите регистрацию примерно через час.
Too many attempts. Please wait before trying again.|Слишком много попыток. Повторите позже.
Unable to complete the request. Check your connection and try again.|Проверьте подключение и повторите попытку.
Registration is currently unavailable.|Регистрация временно недоступна.
Enter a valid email address.|Укажите корректный адрес.
Try signing in with this email.|Попробуйте войти с этой почтой.
Choose a longer password with letters, numbers and symbols.|Используйте более длинный пароль с буквами, цифрами и символами.`.split('\n').map(s=>s.split('|')))
 function translate(el){
  if(el.nodeType===3){
   const text=el.data.trim()
   if(!text)return
   const value=dictionary.get(text)??text.replace(/^(\d) of 5 requirements met$/, 'Выполнено $1 из 5 условий').replace(/^Interactive demo  \/  (\d) of 3$/,'Демо · $1 из 3').replace(/^Simulate /,'Симуляция ').replace(/^Apr /,'Апр ').replace('Simulation','Модель').replace(/^(Disconnect|Connect) (.+) of (storage|generation) capacity in your simulation\.$/,(_,action,size)=> (action==='Connect'?'Подключить ':'Отключить ')+size+' в симуляции.')
   if(value!==text)el.data=el.data.replace(text,value)
  }else if(el.nodeType===1&&!el.matches('script,style,#studio,#notice,.identity'))el.childNodes.forEach(translate)
 }
 translate(document.body)
 const observer=new MutationObserver(changes=>{for(const r of changes)r.addedNodes.forEach(translate)})
 for(const selector of ['dialog','header','#board'])observer.observe(document.querySelector(selector),{childList:true,subtree:true})
}
