const header = document.querySelector('#header');
const main = document.querySelector('#main');
const footer = document.querySelector('#footer');
const dialog = document.querySelector('#dialog');
const toast = document.querySelector('#toast');
const storageKey = 'hockey-staff-prototype-v1';

function savedState() {
  try { return JSON.parse(sessionStorage.getItem(storageKey)) || {}; }
  catch { return {}; }
}

const saved = savedState();
const state = {
  market: saved.market || 'cn',
  lang: saved.lang || 'zh',
  signedIn: saved.signedIn || false,
  cart: saved.cart || {cn:[], eu:[]},
  records: saved.records || []
};
let activityFilter = 'all';
let shopFilter = 'all';
let accountFilter = 'booking';
let currentPath = '';
let toastTimer;
let pendingBooking = null;
let pendingOrder = null;
let focusBeforeDialog;

function persist() {
  try { sessionStorage.setItem(storageKey, JSON.stringify(state)); }
  catch { /* This tab can continue in memory. */ }
}

const l = (zh, en) => state.lang === 'zh' ? zh : en;
const pair = (values) => l(values[0], values[1]);
const isChina = () => state.market === 'cn';
const marketName = () => isChina() ? l('中国大陆','Mainland China') : l('欧洲','Europe');
const money = (value, market = state.market) => (market === 'cn' ? '¥' : 'US$') + new Intl.NumberFormat(state.lang === 'zh' ? 'zh-CN' : 'en-US').format(value);
const payments = () => isChina() ? [l('微信支付','WeChat Pay'),l('支付宝','Alipay'),l('银联银行卡','UnionPay')] : ['PayPal'];
const img = (name, alt='', extra='') => `<img src="assets/${name}.webp" alt="${alt}" ${extra}>`;
const url = (path) => '#' + path;
const link = (path,label,cls='') => `<a href="${url(path)}" class="${cls}">${label}</a>`;
const action = (name,label,cls='btn',rest='') => `<button type="button" class="${cls}" data-action="${name}" ${rest}>${label}</button>`;
const arrow = '<span class="arrow" aria-hidden="true">↗</span>';
const play = '<span class="play-icon" aria-hidden="true"></span>';
const brand = `<span class="brand-mark" aria-hidden="true"><span></span><i></i></span><span class="brand-name">HOCKEY<br>STAFF<span class="brand-dot">.</span></span>`;
const navItems = [
  ['home',['首页','Home']],['club',['俱乐部','Club']],['events',['活动','Activities']],
  ['community',['社区','Community']],['shop',['商城','Shop']]
];
const eventTypes = {all:['全部活动','All activities'], camp:['训练营','Camps'], weekend:['周末加训','Weekend training'], select:['Select 评估','Select evaluation']};
const shopTypes = {all:['全部装备','All gear'], skates:['冰球鞋','Skates'], stick:['球杆','Sticks'], protect:['防护装备','Protection']};
const cart = () => state.cart[state.market];
const quantity = () => cart().reduce((total, item) => total + item.count, 0);
const countSum = () => cart().reduce((total,item) => total + products.find(product => product.id === item.id).cost[state.market] * item.count, 0);
const proof = (record) => record.kind === 'wait' ? l('候补已登记','Waitlist requested') : record.kind === 'booking' ? l('支付成功 · 待审核','Payment simulated · Review pending') : l('支付成功 · 待发货','Payment simulated · Awaiting dispatch');

function renderHeader(section) {
  header.innerHTML = `<div class="nav-shell shell">
    <a href="#home" class="brand" aria-label="Hockey Staff ${l('首页','home')}">${brand}</a>
    <nav id="main-nav" class="main-nav" aria-label="${l('主导航','Main navigation')}">
      ${navItems.map(([key,name]) => `<a href="#${key}" ${key === section ? 'aria-current="page"' : ''}>${pair(name)}</a>`).join('')}
    </nav>
    <div class="nav-tools">
      ${action('locale',`<span class="globe" aria-hidden="true"></span><span class="market-long">${marketName()}</span><span class="market-short">${isChina() ? 'CN' : 'EU'}</span><span class="chevron" aria-hidden="true"></span>`,'market-button','aria-haspopup="dialog"')}
      <a class="bag-control" href="#cart" aria-label="${l('购物车','Bag')} (${quantity()})"><span class="bag-icon" aria-hidden="true"></span>${quantity() ? `<span class="bag-count">${quantity()}</span>` : ''}</a>
      ${link('account',state.signedIn ? l('我的账户','My account') : l('会员入口','Member access'),'btn small account-link')}
      ${action('menu','<span class="menu-lines" aria-hidden="true"></span>','menu-button',`aria-label="${l('打开导航','Open navigation')}" aria-expanded="false" aria-controls="main-nav"`)}
    </div>
  </div>`;
}

function renderFooter() {
  footer.innerHTML = `<div class="shell foot-layout">
    <div><a href="#home" class="brand" aria-label="Hockey Staff">${brand}</a><p>${l('青少年冰球训练与国际赛事项目','Youth hockey training and international competition')}</p></div>
    <div class="foot-links">${navItems.slice(1).map(([key, name]) => link(key,pair(name))).join('')}${link('account',l('我的账户','My account'))}</div>
    <div class="foot-contact"><span>${l('联系 Hockey Staff','Contact Hockey Staff')}</span><a href="mailto:tsipande@gmail.com">tsipande@gmail.com</a></div>
  </div><div class="shell foot-base"><span>Hockey Staff</span><span>${l('客户评审原型 · 活动、商品与交易数据均为演示','Review prototype · Activities, products and transactions use sample data')}</span></div>`;
}

function sectionTitle(title, text, right='') {
  return `<div class="section-title"><div><h2>${title}</h2><p>${text}</p></div>${right}</div>`;
}

function listingIntro(title,desc,tag) {
  return `<header class="page-intro"><div class="shell">${tag ? `<p class="mini-tag">${tag}</p>` : ''}<h1>${title}</h1><p>${desc}</p></div></header>`;
}

function eventCard(event) {
  const total = event.slots.reduce((sum, slot) => sum + slot[2], 0);
  return `<article class="event-card">
    <a class="event-media" href="#event/${event.id}" aria-label="${pair(event.name)}">
      ${img(event.photo,'','loading="lazy"')}
      <span class="date-block"><strong>${event.day}</strong><span>${pair(event.month)}</span></span>
    </a>
    <div class="event-text">
      <div class="card-labels"><span class="tag">${pair(eventTypes[event.type])}</span><span>${event.level}</span></div>
      <h3>${link('event/'+event.id,pair(event.name))}</h3>
      <p>${pair(event.place)} <span aria-hidden="true">/</span> ${l('剩余','Places left')}${l(' ',' ')}${total}${l(' 个','')}</p>
      <div class="card-base"><span class="price">${money(event.cost)} <small>${l('/ 人','/ player')}</small></span>${link('event/'+event.id,`${l('查看详情','View details')} ${arrow}`,'text-link')}</div>
    </div>
  </article>`;
}

function productCard(product) {
  return `<article class="product-card">
    <a href="#product/${product.id}" class="product-media">${img(product.photo,pair(product.name),'loading="lazy"')}</a>
    <div class="product-text"><p class="product-type">${pair(shopTypes[product.category])}</p>
    <h3>${link('product/'+product.id,pair(product.name))}</h3>
    <div class="card-base"><strong class="price">${money(product.cost[state.market])}</strong>${link('product/'+product.id,l('选规格','Select options')+' '+arrow,'text-link')}</div></div>
  </article>`;
}

function home() {
  return `<section class="hero">
    ${img('hero',l('Hockey Staff 教练与青少年球员在冰上合练','Hockey Staff coach skating alongside junior players'),'class="hero-photo" fetchpriority="high"')}
    <div class="hero-shade"></div>
    <div class="shell hero-inner">
      <div class="hero-copy">
        <p class="hero-kicker"><span></span>${l('Hockey Staff 青少年冰球计划','Hockey Staff youth development')}</p>
        <h1>${l('从第一步滑行，<br>到国际赛场。','From first strides<br>to the world stage.')}</h1>
        <p class="hero-description">${l('跟教练练技术，和来自各地的队友一起上冰。','Develop your game with dedicated coaches and take the ice alongside teammates from around the world.')}</p>
        <div class="actions">${link('events',l('探索训练活动','Explore activities')+' '+arrow,'btn')}${link('club',l('认识俱乐部','Meet the club'),'btn glass')}</div>
      </div>
      ${action('video',play+`<span>${l('观看训练片段','Watch training film')}</span>`,'film-button')}
    </div>
  </section>
  <section class="home-events"><div class="shell">
    ${sectionTitle(l('近期活动','Upcoming activities'),l('按年龄与水平，找到适合你的下一次上冰。','Find your next ice session by age and level.'),link('events',l('全部活动','All activities')+' '+arrow,'btn secondary'))}
    <div class="section-context"><span class="pin" aria-hidden="true"></span>${marketName()} <span class="muted">/ ${l('演示场次','Sample sessions')}</span></div>
    <div class="three-grid">${events.filter(event => event.market === state.market).map(eventCard).join('')}</div>
  </div></section>
  <section class="shell home-coach">
    <div class="coach-photo">${img('coach',l('主教练 Anton Tsipan','Head coach Anton Tsipan'),'loading="lazy"')}</div>
    <div class="coach-copy"><p class="mini-tag">${l('创始人兼主教练','Founder and head coach')}</p><h2>Anton Tsipan</h2><p>${l('从滑行、控球到比赛判断，Anton 帮助青少年把每一次训练中的进步带回自己的球队。','From skating and puck control to reading the game, Anton helps young players bring what they learn back to their own teams.')}</p>${link('club',l('认识教练与训练体系','Meet the coach')+' '+arrow,'btn secondary')}</div>
  </section>
  <section class="community-feature">
    <div class="shell community-inner">
      <div><p class="mini-tag">${l('俱乐部社区','Club community')}</p><h2>${l('相聚在冰上。','Together on the ice.')}</h2><p>${l('看看营地里的训练日常，认识来自不同球队的伙伴，找到自己的下一步。','See what camp feels like, meet players from other clubs and find your own next step.')}</p>${link('community',l('走进社区','Explore the community')+' '+arrow,'btn')}</div>
      ${img('community',l('队员围在战术板旁听教练讲解','Players listening to the coach at the tactics board'),'loading="lazy"')}
    </div>
  </section>
  <section class="shell section-space">${sectionTitle(l('冰球装备','Hockey gear'),l('从第一双冰鞋到日常训练装备。','From your first pair of skates to everyday training gear.'),link('shop',l('逛商城','Browse shop')+' '+arrow,'btn secondary'))}<div class="four-grid">${products.map(productCard).join('')}</div></section>`;
}

function club() {
  return `${listingIntro(l('认识 Hockey Staff','Meet Hockey Staff'),l('连接不同俱乐部的青少年球员，让训练中的进步回到自己的球队。','Connecting junior players across clubs and bringing progress back to their home teams.'))}
  <section class="shell home-coach"><div class="coach-photo">${img('coach',l('Anton Tsipan 主教练肖像','Portrait of head coach Anton Tsipan'))}</div>
  <div class="coach-copy"><p class="mini-tag">${l('创始人兼主教练','Founder and head coach')}</p><h2>Anton Tsipan</h2><p>${l('曾在白俄罗斯冰球顶级联赛效力，持有德国教练执照。训练关注滑行技术、个人技能和比赛判断。','A former Belarusian Extraliga player with a German coaching licence. His sessions focus on skating, individual skills and reading the game.')}</p><p>${l('训练负责人还包括高级教练 Vladyslav Sushkov。教练阵容按活动安排。','Senior coach Vladyslav Sushkov also leads the programme. The coaching team varies by activity.')}</p>${link('events',l('查看训练活动','View training activities')+' '+arrow,'btn')}</div></section>
  <section class="soft-section"><div class="shell section-space">${sectionTitle(l('训练与比赛','Training and competition'),l('选择符合球员当前阶段的训练和比赛机会。','Find training and competition suited to the player’s current stage.'))}<div class="four-grid program-grid">${[
  ['训练营','Camps','集中上冰与陆地训练。','Focused on- and off-ice training.'],['个别训练','Private training','按个人目标打磨技术。','Individual feedback on specific skills.'],['跨俱乐部选拔队','Select Teams','按项目选拔并组队。','Selected rosters for specific events.'],['国际赛事','International tournaments','在比赛中接触不同打法。','Encounter different styles of play.']
  ].map(program => `<article><h3>${l(program[0],program[1])}</h3><p>${l(program[2],program[3])}</p></article>`).join('')}</div></div></section>`;
}

function filterMenu(items, current, kind) {
  return `<div class="filters" aria-label="${l('筛选','Filter')}">${Object.entries(items).map(([id,label]) => action(kind,pair(label),'filter',`data-value="${id}" aria-pressed="${id === current}"`)).join('')}</div>`;
}

function activities() {
  const picked = events.filter(event => event.market === state.market && (activityFilter === 'all' || activityFilter === event.type));
  return `${listingIntro(l('冰球活动','Hockey activities'),l('浏览训练营、周末加训与 Select 评估。按活动查看时间、年龄组和可报场次。','Browse camps, weekend training and Select evaluation. Check dates, age groups and places for each activity.'),marketName()+' / '+l('演示场次','Sample sessions'))}
  <section class="shell section-space listing">${filterMenu(eventTypes,activityFilter,'event-filter')}<div class="three-grid">${picked.map(eventCard).join('')}</div></section>`;
}

function eventDetail(event) {
  const slotRows = event.slots.map((slot, index) => {
    const sold = !slot[2];
    const time = event.type === 'weekend' && index === 1 ? event.time.replace('10:00–11:30','14:00–15:30') : event.time;
    return `<button class="slot" type="button" data-action="book" data-id="${event.id}" data-index="${index}"><span><strong>${pair(slot)}</strong><small>${time} · ${sold ? l('已满员','Full') : l('剩余 ','Places left: ')+slot[2]}</small></span><span class="slot-cta">${sold ? l('加入候补','Join waitlist') : l('选择场次','Select')}${arrow}</span></button>`;
  }).join('');
  return `<section class="shell detail-space">
    <div class="crumb">${link('events',l('← 全部活动','← All activities'))} <span>${l('演示场次','Sample session')}</span></div>
    <div class="detail-layout">
      <div class="detail-main"><div class="detail-image">${img(event.photo,'')}</div><div class="card-labels"><span class="tag">${pair(eventTypes[event.type])}</span><span>${event.level}</span></div>
      <h1>${pair(event.name)}</h1><p class="lede">${pair(event.desc)}</p>
      <div class="facts"><div><span>${l('日期','Date')}</span><strong>${pair(event.date)}</strong></div><div><span>${l('地点','Venue')}</span><strong>${pair(event.venue)}</strong></div><div><span>${l('年龄组','Age groups')}</span><strong>${event.level}</strong></div></div>
      ${action('jump-session',l('查看可报场次','View available sessions'),'btn mobile-select')}
      <div class="details-stack">
        <details open><summary>${l('日程与训练重点','Schedule and training focus')}</summary><p>${l('报到与热身后进行滑行和控球练习，随后做小场对抗和教练复盘。请以所选场次的当地时间为准。','Check in and warm up, then practise skating and puck control before a small-area game and a coach debrief. Times are local to the selected venue.')}</p></details>
        <details><summary>${l('教练与装备','Coaches and gear')}</summary><p>${l('示例由 Hockey Staff 教练组带训。请准备冰鞋、球杆、全套护具和饮水。','A Hockey Staff coaching team is shown in this example. Bring skates, a stick, full protective gear and water.')}</p>${link('club',l('了解教练团队','Meet the coaching team'),'text-link')}</details>
        <details><summary>${l('报名须知与退改','Registration and changes')}</summary><p>${l('未成年人由监护人报名，并确认参与同意与风险告知。实际材料清单、报名截止和退改条件由活动方确认。','A guardian completes the booking and acknowledges participation consent and risks for minors. The organiser confirms documents, deadlines and change terms.')}</p></details>
      </div></div>
      <aside class="side-panel"><h2 id="session-heading" tabindex="-1">${l('选择场次或分组','Choose a group or session')}</h2><p class="side-price">${money(event.cost)} <span>${l('/ 人','/ player')}</span></p><div class="slot-list">${slotRows}</div><p class="note">${l('现场时间与名额均为演示数据。','Times and availability are sample data.')}</p></aside>
    </div>
  </section>`;
}

function community() {
  return `${listingIntro(l('冰场之外，也是一队。','A team beyond the rink.'),l('营地故事、训练影像和球员发展机会，都在这里。','Find camp stories, training films and player development opportunities.'))}
    <section class="shell section-space"><div class="three-grid">${stories.map(story => `<article class="story-card">
      <a href="#story/${story.id}" class="story-photo" aria-label="${pair(story.name)}">${img(story.photo,'')}${story.id === 'ice-time' ? `<span class="story-play">${play}</span>` : ''}</a>
      <div><p class="mini-tag">${pair(story.label)}</p><h2>${link('story/'+story.id,pair(story.name))}</h2><p>${pair(story.desc)}</p>${link('story/'+story.id,l('阅读与观看','Explore')+' '+arrow,'text-link')}</div>
    </article>`).join('')}</div></section>
    <section class="soft-section"><div class="shell section-space"><h2>${l('球员成长路径','Player pathway')}</h2><ol class="pathway">${['Development','Select','AA','AAA','Elite'].map(level => `<li>${level}</li>`).join('')}</ol>
    <p class="lede">${l('教练根据年龄、位置、训练水平和项目要求评估球员，帮助他们找到下一步。','Coaches assess age, position, level and programme requirements to guide each player’s next step.')}</p>${link('story/select-path',l('了解国际 Player Pool','About the international Player Pool')+' '+arrow,'btn secondary')}</div></section>`;
}

function storyDetail(story) {
  let media = img(story.photo,'','class="article-photo"');
  if (story.id === 'one-rink') media += `<div class="gallery">${['group','team','camp'].map(photo => action('photo',img(photo,l('营地训练相册','Camp training gallery')),'gallery-item',`data-value="${photo}"`)).join('')}</div>`;
  if (story.id === 'ice-time') media = trainingVideo();
  return `<article class="shell article detail-space"><div class="crumb">${link('community',l('← 返回社区','← Back to community'))}</div><p class="mini-tag">${pair(story.label)}</p><h1>${pair(story.name)}</h1><p class="lede">${pair(story.desc)}</p>${media}${story.id === 'select-path' ? link('events',l('寻找评估训练','Find evaluation activities')+' '+arrow,'btn') : ''}</article>`;
}

function storePage() {
  const picked = products.filter(product => shopFilter === 'all' || product.category === shopFilter);
  return `${listingIntro(l('冰球装备商城','Hockey gear shop'),l('按品类浏览训练装备，查看适用规格和结算市场。','Browse training gear by category and check size options and your checkout market.'),marketName()+' / '+l('示例商品','Sample products'))}
  <section class="shell listing section-space">${filterMenu(shopTypes,shopFilter,'shop-filter')}<div class="four-grid">${picked.map(productCard).join('')}</div></section>`;
}

function productDetail(product) {
  return `<section class="shell detail-space"><div class="crumb">${link('shop',l('← 装备商城','← Gear shop'))}<span>${l('示例商品','Sample product')}</span></div>
    <div class="detail-layout product-detail">
      <div class="product-media">${img(product.photo,pair(product.name))}<span class="image-caption">${l('商品示意图','Illustrative image')}</span></div>
      <div><p class="mini-tag">${pair(shopTypes[product.category])}</p><h1>${pair(product.name)}</h1><strong class="side-price">${money(product.cost[state.market])}</strong><p class="lede">${pair(product.note)}</p>
      <form data-form="add-cart" data-id="${product.id}" class="stack">
        <fieldset><legend>${pair(product.option)}</legend><div class="option-row">${product.options.map((option,index) => `<label class="option ${product.sold === index ? 'sold' : ''}"><input type="radio" name="option" value="${index}" required ${product.sold === index ? 'disabled' : ''}><span>${option}${product.sold === index ? ' · '+l('售罄','Sold out') : ''}</span></label>`).join('')}</div></fieldset>
        <p class="note">${isChina() ? l('人民币含税示例价。配送费用在结算页展示。','Sample tax-inclusive CNY price. Shipping is shown at checkout.') : l('美元示例价。运费与预估税费在结算页列出。','Sample USD price. Shipping and estimated taxes are shown at checkout.')}</p>
        <button class="btn" type="submit">${l('加入购物车','Add to bag')}</button>
        ${link('cart',l('查看购物车','View bag'),'text-link')}
      </form></div>
    </div></section>`;
}

function cartPage() {
  const contents = cart().map((item, index) => {
    const product = products.find(entry => entry.id === item.id);
    return `<article class="cart-row">${img(product.photo,'','class="cart-photo"')}<div><h3>${link('product/'+product.id,pair(product.name))}</h3><p>${product.options[item.option]} / ${money(product.cost[state.market])}</p><div class="qty">${action('qty','−','qty-button',`data-index="${index}" data-value="-1" aria-label="${l('减少数量','Decrease quantity')}" ${item.count === 1 ? 'disabled' : ''}`)}<span>${item.count}</span>${action('qty','+','qty-button',`data-index="${index}" data-value="1" aria-label="${l('增加数量','Increase quantity')}" ${item.count === 5 ? 'disabled' : ''}`)}</div></div>${action('remove',l('移除','Remove'),'text-link',`data-index="${index}"`)}</article>`;
  }).join('');
  return `${listingIntro(l('购物车','Your bag'),marketName())}<section class="shell section-space listing">
    ${quantity() ? `<div class="detail-layout"><div>${contents}</div><aside class="side-panel"><h2>${l('商品小计','Items subtotal')}</h2><p class="side-price">${money(countSum())}</p><p class="note">${l('运费与税费在结算页确认。','Confirm shipping and taxes at checkout.')}</p>${action('checkout',l('去结算','Checkout'),'btn block')}</aside></div>` : emptyState(l('购物车还是空的','Your bag is empty'),link('shop',l('查看装备','Browse gear'),'btn'))}</section>`;
}

function emptyState(title, control) {
  return `<div class="empty"><h2>${title}</h2>${control}</div>`;
}

function account() {
  const toolbar = filterMenu({booking:['我的报名','My bookings'],order:['我的订单','My orders']},accountFilter,'account-filter');
  const records = state.records.filter(record => accountFilter === 'order' ? record.kind === 'order' : record.kind !== 'order');
  return `${listingIntro(l('我的 Hockey Staff','My Hockey Staff'),l('在同一个账户里查看报名、候补与装备订单。','View camp bookings, waitlist requests and gear orders in one account.'))}<section class="shell section-space listing">
  ${state.signedIn ? `${toolbar}${records.length ? `<div class="records">${records.map(record => `<article class="record"><div><p class="mini-tag">${record.id}</p><h3>${pair(record.title)}</h3><p>${proof(record)}${record.amount ? ' / '+money(record.amount,record.market) : ''}</p></div>${action('record',l('查看记录','View record'),'btn secondary',`data-id="${record.id}"`)}</article>`).join('')}</div>` : emptyState(l('还没有相关记录','No records yet'),link(accountFilter === 'order' ? 'shop' : 'events',accountFilter === 'order' ? l('逛商城','Browse shop') : l('查看活动','Browse activities'),'btn'))}${action('logout',l('退出演示账户','Sign out of demo account'),'text-link leave')}` : emptyState(l('使用演示账户继续','Continue with a demo account'),action('login',l('进入演示账户','Use demo account')))}</section>`;
}

function render() {
  const [route, id] = (location.hash.slice(1) || 'home').split('/');
  document.documentElement.lang = l('zh-CN','en');
  document.querySelector('.skip').textContent = l('跳至内容','Skip to content');
  document.title = l('Hockey Staff | 冰球俱乐部原型','Hockey Staff | Club prototype');
  let section = route;
  let contents;
  switch (route) {
    case 'home': contents = home(); break;
    case 'club': contents = club(); break;
    case 'events': contents = activities(); break;
    case 'event': {
      section = 'events';
      const event = events.find(item => item.id === id && item.market === state.market);
      contents = event ? eventDetail(event) : activities();
      break;
    }
    case 'community': contents = community(); break;
    case 'story': {
      section = 'community';
      const story = stories.find(item => item.id === id);
      contents = story ? storyDetail(story) : community();
      break;
    }
    case 'shop': contents = storePage(); break;
    case 'product': {
      section = 'shop';
      const product = products.find(item => item.id === id);
      contents = product ? productDetail(product) : storePage();
      break;
    }
    case 'cart': contents = cartPage(); break;
    case 'account': contents = account(); break;
    default: section = 'home'; contents = home();
  }
  renderHeader(section);
  main.innerHTML = contents;
  renderFooter();
  if (location.hash !== currentPath) {
    currentPath = location.hash;
    toast.hidden = true;
    window.scrollTo(0,0);
    main.focus({preventScroll:true});
  }
}

function toastMessage(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; },3200);
}

function showDialog(title, body, size='') {
  if (!dialog.open) focusBeforeDialog = document.activeElement;
  dialog.className = size;
  dialog.setAttribute('aria-labelledby','dialog-title');
  dialog.innerHTML = `<div class="dialog-inner"><header class="dialog-head"><h2 id="dialog-title" tabindex="-1">${title}</h2>${action('close','×','close-button',`aria-label="${l('关闭','Close')}"`)}</header>${body}</div>`;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  dialog.querySelector('#dialog-title').focus();
}
dialog.addEventListener('close', () => {
  if (dialog.open) return;
  dialog.innerHTML = '';
  const returnFocus = focusBeforeDialog?.isConnected ? focusBeforeDialog : main;
  returnFocus.focus({preventScroll:true});
});
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });

function localeDialog() {
  showDialog(l('地区与语言','Market and language'),`<form class="stack" data-form="locale">
    <label>${l('结算市场','Checkout market')}<select name="market"><option value="cn" ${isChina() ? 'selected' : ''}>${l('中国大陆 · 人民币（CNY）','Mainland China · CNY')}</option><option value="eu" ${isChina() ? '' : 'selected'}>${l('欧洲 · 美元（USD）','Europe · USD')}</option></select></label>
    <label>${l('显示语言','Display language')}<select name="language"><option value="zh" ${state.lang === 'zh' ? 'selected' : ''}>简体中文</option><option value="en" ${state.lang === 'en' ? 'selected' : ''}>English</option></select></label>
    <p class="note">${l('切换地区时使用当地默认语言。你也可以单独选择界面语言。','Changing market selects its default language. You can also choose the language independently.')}</p>
    <button class="btn" type="submit">${l('应用设置','Apply preferences')}</button></form>`);
  const form = dialog.querySelector('form');
  form.elements.market.addEventListener('change', () => { form.elements.language.value = form.elements.market.value === 'cn' ? 'zh' : 'en'; });
}

function trainingVideo() {
  return `<video class="training-video" controls playsinline preload="metadata" poster="assets/film.webp" aria-label="${l('冰上滑行训练视频','On-ice skating practice video')}"><source src="assets/training.mp4" type="video/mp4"></video>`;
}

function login(next) {
  if (state.signedIn) { next(); return; }
  showDialog(l('进入演示账户','Use a demo account'),`<div class="stack"><p>${l('正式流程在这里验证手机或邮箱。评审时可直接使用示例账户，继续刚才的操作。','The live flow verifies a phone number or email here. Use a sample account to continue where you left off.')}</p><button class="btn" id="demo-signin" type="button">${l('以示例账户继续','Continue with sample account')}</button></div>`);
  document.querySelector('#demo-signin').addEventListener('click', () => {
    state.signedIn = true;
    persist();
    render();
    next();
  },{once:true});
}

function book(event, index) {
  const slot = event.slots[index];
  const full = !slot[2];
  const exists = state.records.find(record => record.bookingKey === event.id+'/'+index);
  if (exists) { showRecord(exists); return; }
  pendingBooking = {event,index,full};
  showDialog(full ? l('加入候补','Join waitlist') : l('填写报名信息','Registration details'),`<form class="stack" data-form="booking">
    <p class="flow-context">${pair(event.name)} / ${pair(slot)}</p>
    <p class="note">${l('使用预设学员与材料演示。','Use the sample player and documents for this walkthrough.')}</p>
    <label>${l('学员','Player')}<select name="player" required><option value="">${l('选择示例学员','Choose a sample player')}</option><option value="demo">${l('示例学员 · 未成年','Sample player · Minor')}</option></select></label>
    <label>${l('报名人','Applicant')}<select name="guardian" required><option value="">${l('选择示例监护人','Choose a sample guardian')}</option><option value="demo">${l('示例监护人','Sample guardian')}</option></select></label>
    <label>${l('资格材料','Eligibility documents')}<select name="documents"><option value="later">${l('截止前补交','Provide before deadline')}</option><option value="sample">${l('使用已上传的示例材料','Use sample uploaded documents')}</option></select></label>
    <label class="checkbox"><input type="checkbox" name="consent" required><span>${l('我以示例监护人身份确认《未成年人参与同意书》和《风险告知书》。','As the sample guardian, I acknowledge the minor participation consent and risk notice.')}</span></label>
    <button type="submit" class="btn">${full ? l('确认加入候补','Confirm waitlist request') : l('确认费用并继续','Review fee and continue')}</button>
  </form>`);
}

function orderForm() {
  const subtotal = countSum();
  const freight = isChina() ? (subtotal >= 699 ? 0 : 18) : 18;
  const tax = isChina() ? 0 : Math.round(subtotal * .08);
  pendingOrder = {subtotal,freight,tax,total:subtotal+freight+tax,titles:cart().map(item => products.find(product => product.id === item.id).name)};
  showDialog(l('确认配送和费用','Review delivery and costs'),`<form class="stack" data-form="order">
    <p class="flow-context">${marketName()} / ${isChina() ? 'CNY' : 'USD'}</p>
    <label>${l('示例收货地址','Sample shipping address')}<select name="address" required><option value="">${l('选择地址','Choose an address')}</option><option value="demo">${isChina() ? l('中国 · 北京市 · 朝阳区 · 示例地址','Sample address · Chaoyang, Beijing, China') : l('德国 · 柏林 · 10115 · 示例地址','Sample address · Berlin 10115, Germany')}</option></select></label>
    <p class="note">${isChina() ? l('国内快递 · 示例时效 2–4 个工作日','Domestic courier · sample timeframe: 2–4 business days') : l('国际快递 · 示例时效 7–12 个工作日，最终关税承担方式待确认。','International courier · sample timeframe: 7–12 business days. Final duty terms are to be confirmed.')}</p>
    <dl class="totals"><div><dt>${l('商品小计','Items subtotal')}</dt><dd>${money(subtotal)}</dd></div><div><dt>${l('运费','Shipping')}</dt><dd>${money(freight)}</dd></div><div><dt>${isChina() ? l('税费已含','Tax included') : l('预估税费','Estimated taxes')}</dt><dd>${isChina() ? '—' : money(tax)}</dd></div><div><dt>${l('示例合计','Sample total')}</dt><dd>${money(pendingOrder.total)}</dd></div></dl>
    <button type="submit" class="btn">${l('选择支付方式','Choose payment method')}</button>
  </form>`);
}

function checkoutPayment(kind, failed=false) {
  const booking = pendingBooking;
  const total = kind === 'booking' ? booking.event.cost : pendingOrder.total;
  showDialog(l('模拟支付','Simulate payment'),`<form class="stack" data-form="payment" data-kind="${kind}">
    <div class="payment-total"><span>${marketName()} / ${isChina() ? 'CNY' : 'USD'}</span><strong>${money(total)}</strong></div>
    <p class="note">${kind === 'booking' ? l('正式流程提交后锁定名额 15 分钟。','The live flow holds a place for 15 minutes after submission.') : l('正式流程下单后锁定库存 30 分钟。','The live flow holds stock for 30 minutes after placing an order.')}</p>
    ${failed ? `<p class="form-error" role="alert">${l('模拟支付未完成。选择支付方式后可重试。','Simulated payment failed. Select a method to try again.')}</p>` : ''}
    <fieldset><legend>${l('支付方式','Payment method')}</legend><div class="option-row">${payments().map((method,index) => `<label class="option"><input type="radio" name="method" value="${index}" ${index === 0 ? 'checked' : ''}><span>${method}</span></label>`).join('')}</div></fieldset>
    <button class="btn" type="submit">${l('模拟支付成功','Simulate successful payment')}</button>
    ${action('payment-fail',l('演示支付失败','Simulate payment failure'),'text-link',`data-value="${kind}"`)}
  </form>`);
}

function makeRecord(kind, documents) {
  const order = kind === 'order';
  const booking = pendingBooking;
  const id = (order ? 'HS-O-' : kind === 'wait' ? 'HS-W-' : 'HS-B-')+String(state.records.length+1).padStart(4,'0');
  const record = order
    ? {kind,id,market:state.market,amount:pendingOrder.total,title:['装备订单','Gear order'],titles:pendingOrder.titles}
    : {kind,id,market:state.market,amount:kind === 'wait' ? 0 : booking.event.cost,title:booking.event.name,slot:booking.event.slots[booking.index].slice(0,2),date:booking.event.date,bookingKey:booking.event.id+'/'+booking.index,documents:documents || booking.documents};
  state.records.unshift(record);
  if (order) { state.cart[state.market] = []; pendingOrder = null; }
  else pendingBooking = null;
  persist();
  render();
  showRecord(record);
}

function showRecord(record) {
  const order = record.kind === 'order';
  showDialog(order ? l('订单记录','Order record') : l('报名记录','Booking record'),`<div class="stack result">
  <span class="result-mark" aria-hidden="true">✓</span><h3>${proof(record)}</h3>
  <p>${record.id} / ${pair(record.title)}</p>
  ${record.slot ? `<p>${pair(record.slot)} / ${pair(record.date)}</p>` : ''}
  ${record.titles ? `<ul>${record.titles.map(title => `<li>${pair(title)}</li>`).join('')}</ul>` : ''}
  ${record.amount ? `<p class="side-price">${money(record.amount,record.market)}</p>` : ''}
  ${record.kind === 'wait' ? `<p class="note">${l('名额释放后再进入支付流程。','Payment becomes available when a place opens.')}</p>` : ''}
  ${record.kind === 'booking' && record.documents === 'later' ? `<p class="note">${l('材料待补交。','Documents pending.')}</p>` : ''}
  ${action('go-records',order ? l('查看我的订单','View my orders') : l('查看我的报名','View my bookings'),'btn',`data-value="${order ? 'order' : 'booking'}"`)}
  ${record.kind === 'booking' ? action('certificate',l('下载演示凭证','Download sample confirmation'),'text-link',`data-id="${record.id}"`) : ''}
  </div>`);
}

function downloadCertificate(record) {
  const contents = ['Hockey Staff',l('演示报名凭证','Sample booking confirmation'),record.id,pair(record.title),pair(record.slot),pair(record.date),proof(record)].join('\n');
  const objectUrl = URL.createObjectURL(new Blob([contents],{type:'text/plain;charset=utf-8'}));
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = record.id+'.txt';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

function rerenderControl(name, value) {
  render();
  document.querySelector(`[data-action="${name}"][data-value="${value}"]`)?.focus({preventScroll:true});
}

document.addEventListener('click', event => {
  if (event.target.closest('#main-nav a') && header.classList.contains('menu-open')) {
    header.classList.remove('menu-open');
    const menu = header.querySelector('.menu-button');
    menu.setAttribute('aria-expanded','false');
    menu.setAttribute('aria-label',l('打开导航','Open navigation'));
    menu.focus({preventScroll:true});
  }
  const control = event.target.closest('[data-action]');
  if (!control) return;
  const {action:name,id,value} = control.dataset;
  const index = Number(control.dataset.index);
  switch (name) {
    case 'menu': {
      const open = control.getAttribute('aria-expanded') === 'true';
      control.setAttribute('aria-expanded', String(!open));
      control.setAttribute('aria-label',open ? l('打开导航','Open navigation') : l('关闭导航','Close navigation'));
      header.classList.toggle('menu-open', !open);
      break;
    }
    case 'locale': localeDialog(); break;
    case 'close': dialog.close(); break;
    case 'video': showDialog(l('冰上训练片段','On-ice training film'),trainingVideo(),'wide-dialog'); break;
    case 'photo': showDialog(l('营地训练相册','Camp training gallery'),img(value,l('冰球训练实拍','Hockey practice photograph')),'wide-dialog'); break;
    case 'event-filter': activityFilter = value; rerenderControl(name,value); break;
    case 'shop-filter': shopFilter = value; rerenderControl(name,value); break;
    case 'account-filter': accountFilter = value; rerenderControl(name,value); break;
    case 'jump-session': {
      const heading = document.querySelector('#session-heading');
      heading.closest('aside').scrollIntoView({block:'start'});
      heading.focus({preventScroll:true});
      break;
    }
    case 'book': login(() => book(events.find(item => item.id === id),index)); break;
    case 'checkout': login(orderForm); break;
    case 'login': login(() => { dialog.close(); toastMessage(l('已进入演示账户','You are signed into the demo account')); }); break;
    case 'logout': state.signedIn = false; persist(); render(); main.focus({preventScroll:true}); break;
    case 'qty': cart()[index].count += Number(value); persist(); render(); main.querySelector(`[data-action="qty"][data-index="${index}"]:enabled`)?.focus({preventScroll:true}); break;
    case 'remove': cart().splice(index,1); persist(); render(); main.focus({preventScroll:true}); break;
    case 'payment-fail': checkoutPayment(value,true); break;
    case 'record': showRecord(state.records.find(record => record.id === id)); break;
    case 'certificate': downloadCertificate(state.records.find(record => record.id === id)); break;
    case 'go-records':
      accountFilter = value;
      dialog.close();
      if (location.hash === '#account') render();
      else location.hash = 'account';
      break;
  }
});

document.addEventListener('submit', event => {
  const form = event.target.closest('[data-form]');
  if (!form) return;
  event.preventDefault();
  const fields = new FormData(form);
  switch (form.dataset.form) {
    case 'locale': {
      const previousMarket = state.market;
      state.market = fields.get('market');
      state.lang = fields.get('language');
      toast.hidden = true;
      persist();
      dialog.close();
      if (previousMarket !== state.market) {
        pendingBooking = null;
        pendingOrder = null;
        if (location.hash.startsWith('#event/')) { location.hash = 'events'; return; }
      }
      render();
      header.querySelector('[data-action="locale"]').focus({preventScroll:true});
      break;
    }
    case 'add-cart': {
      const option = Number(fields.get('option'));
      const product = products.find(item => item.id === form.dataset.id);
      const entry = cart().find(item => item.id === product.id && item.option === option);
      if (entry && entry.count === 5) {
        toastMessage(l('该规格最多可添加 5 件示例商品','Maximum 5 units of this sample option'));
        return;
      }
      if (entry) entry.count += 1;
      else cart().push({id:product.id,option,count:1});
      persist();
      renderHeader('shop');
      toastMessage(l('已加入购物车','Added to bag'));
      break;
    }
    case 'booking':
      pendingBooking.documents = fields.get('documents');
      if (pendingBooking.full) makeRecord('wait');
      else checkoutPayment('booking');
      break;
    case 'order': checkoutPayment('order'); break;
    case 'payment': makeRecord(form.dataset.kind); break;
  }
});

window.addEventListener('hashchange', () => {
  if (dialog.open) dialog.close();
  render();
});
render();
