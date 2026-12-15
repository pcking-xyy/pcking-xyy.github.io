import { content } from './content.js?v=20261214-paint1';
import { renderChapterVisual } from './chapter-visuals.js?v=20261118-reader';
const $ = selector => document.querySelector(selector);
const text = (selector, value) => { $(selector).textContent = value; };
function element(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value !== undefined) node.textContent = value;
  return node;
}
// 自绘装饰图，仅辅助解释项目概念，不代表检测画面或统计数据。
function displayTitle(title) {
  return title.replace('石拱桥数据','石拱桥\n数据').replace('网络与反向','网络\n与反向');
}
const outcomes = {
  'fire-smoke':'从图片、视频或摄像头里定位火焰和烟雾，再用 Gemma 3 辅助复核部分候选区域。',
  'lebo-parking':'为停车咨询设计客服语料和微调方案，区分哪些问题需要查规则、追问或转人工。',
  'werewolf':'让五人局的主持系统引导游戏、控制倒计时，并通过手势统计投票。',
  'stone-bridges':'把桥梁资料整理成四种图表，从年代、位置和结构三个角度比较石拱桥。',
  'xor-mlp':'在两个框架中复现 XOR 训练，四个样本全部判对，并用手算结果核验自动求导。',
  'ai-painting-master':'体验 16 种画风、双画风融合与局部绘画，查看 60 组实测和课程答辩。'
};
function poster(theme) {
  const etch = Array.from({length:13},(_,index) => '<path transform="translate(0 '+index*4+')" d="M-20 142Q45 143 78 116T225 84"/>').join('');
  const drawing = {
    fire: `<rect width="200" height="220" fill="#f3bf80"/><circle cx="130" cy="72" r="52" fill="#fcf1ce"/>
      <path d="M0 94 44 79 74 105 170 63 200 68V220H0" fill="#e9723a"/>
      <path d="M0 87 70 127 125 104 151 133 200 114V220H0" fill="#b94427"/>
      <path d="M0 175 66 137 151 166 200 130V220H0" fill="#682c28"/>
      <g fill="none" stroke="#fff9db" opacity=".66">${etch}</g>
      <g stroke="#fff" fill="none" stroke-width="2"><path d="M55 114v-15h15m53 0h15v15m0 43v15h-15m-53 0H55v-15"/><path d="M96 112c5 21-22 23-10 41 20 12 35-14 10-41Z" fill="#ffd984"/></g>`,
    support: `<rect width="200" height="220" fill="#b3d5d6"/><path fill="#267389" d="M-18 25h125a38 38 0 0 1 38 38v25a38 38 0 0 1-38 38H71l-44 37v-37h-45z"/><path fill="#f9f1d8" d="M217 85H89a28 28 0 0 0-28 28v29a28 28 0 0 0 28 28h45l35 30v-30h48z"/><path fill="#162e43" d="M145 85v3a38 38 0 0 1-38 38H61v-13a28 28 0 0 1 28-28Z"/><g fill="#e59353"><circle r="5" cx="98" cy="145"/><circle r="5" cx="120" cy="145"/><circle r="5" cx="142" cy="145"/></g>`,
    game: `<rect width="200" height="220" fill="#253058"/><circle cx="94" cy="93" r="71" fill="#ffe1a0"/><circle cx="127" cy="62" r="61" fill="#253058"/><path fill="#768bab" d="M0 190 44 148 77 163 156 82 200 121V220H0"/><path d="M0 175 44 120 102 172 171 142 200 177V220H0" fill="#151d36"/><g fill="#fffada"><circle r="3" cx="150" cy="42"/><circle r="2" cx="117" cy="75"/><circle r="3" cx="71" cy="29"/><circle r="2" cx="24" cy="155"/><circle r="3" cx="180" cy="70"/></g>`,
    bridge: `<rect width="200" height="220" fill="#c6d6c1"/><circle cx="141" cy="49" r="30" fill="#e9905e"/><rect y="136" width="200" height="84" fill="#58988b"/><path d="M-10 145V86Q100 43 210 86v59H189C188 53 12 53 11 145Z" fill="#214d47"/><path d="M0 131V95Q100 56 200 95v36" stroke="#fffbe7" fill="none"/><g stroke="#d3e2d5" stroke-width="2" fill="none" transform="translate(0,40)">${etch}</g>`,
    mlp: `<rect width="200" height="220" fill="#dbc2c8"/><path d="M0 35H200M0 185H200M25 0V220M175 0V220M25 35 175 185M175 35 25 185" stroke="#734061" fill="none"/><circle r="34" cx="55" cy="63" fill="#793c60"/><circle r="34" cx="145" cy="157" fill="#793c60"/><circle r="34" cx="55" cy="157" fill="#fff4e8"/><circle r="34" cx="145" cy="63" fill="#fff4e8"/>`
  };
  return '<svg viewBox="0 0 200 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'+(drawing[theme] || '')+'</svg>';
}

const drawings = {
  support: '<svg viewBox="0 0 420 180" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="44" width="104" height="85" rx="16" fill="#d0e3e8" stroke="#94b8c3"/><path d="M47 66h52M47 81h39M47 96h48" stroke="#558592" stroke-width="3" stroke-linecap="round"/><path d="m46 129-10 15v-26" fill="#d0e3e8" stroke="#94b8c3"/><path d="M130 86h40m-6-5 6 5-6 5" stroke="#789fa9" stroke-width="1.5"/><rect x="175" y="31" width="98" height="46" rx="10" fill="#f5fafb" stroke="#9bbbc4"/><text x="224" y="59" text-anchor="middle" font-family="Arial,sans-serif" font-size="15" fill="#376a78">RAG</text><rect x="175" y="103" width="98" height="46" rx="10" fill="#f5fafb" stroke="#9bbbc4"/><text x="224" y="131" text-anchor="middle" font-family="Arial,sans-serif" font-size="14" fill="#376a78">QLoRA</text><path d="M224 77v26m-4-5 4 5 4-5M273 54h34v34h16m-5-4 5 4-5 4M273 126h34V88" stroke="#789fa9" stroke-width="1.5"/><rect x="327" y="62" width="67" height="51" rx="11" fill="#477d8c"/><path d="M342 78h36M342 89h25" stroke="#eff8f9" stroke-width="3" stroke-linecap="round"/><path d="m345 113-8 10v-15" fill="#477d8c"/></svg>',
  fire: '<svg viewBox="0 0 420 180" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="24" y="35" width="103" height="110" rx="18" fill="#efd4c2" stroke="#d7ac91"/><path d="M76 53c8 22-14 28-7 40 8-2 11-12 11-12 25 17 29 33 17 47-11 14-37 14-48-2-13-20 6-35 13-44 6-8 10-18 14-29Z" fill="#bb6844"/><path d="M76 100c4 10 13 14 10 22-3 8-16 9-20 1-4-8 5-14 10-23Z" fill="#faeee4"/><path d="M127 90h42m-6-5 6 5-6 5" stroke="#b07c60" stroke-width="1.5"/><rect x="174" y="58" width="112" height="59" rx="12" fill="#fff9f2" stroke="#c89a7f"/><text x="230" y="84" text-anchor="middle" font-family="Arial,sans-serif" font-size="16" fill="#7b432b">YOLO</text><path d="M194 99h20m8 0h20m8 0h16" stroke="#d5a890" stroke-width="3" stroke-linecap="round"/><path d="M286 87h90m-6-5 6 5-6 5" stroke="#b07c60" stroke-width="1.5"/><circle cx="388" cy="87" r="11" fill="#a25b3b"/><path d="m383 87 4 4 6-8" stroke="#fff9f2" stroke-width="1.5"/><path d="M230 117v31h113V99" stroke="#b07c60" stroke-dasharray="3 4"/><rect x="254" y="135" width="75" height="26" rx="6" fill="#fff9f2" stroke="#c89a7f"/><text x="291" y="152" text-anchor="middle" font-family="Arial,sans-serif" font-size="12" fill="#7b432b">Gemma 3</text></svg>',

  game: '<svg viewBox="0 0 350 140" fill="none" xmlns="http://www.w3.org/2000/svg"><ellipse cx="175" cy="75" rx="120" ry="40" stroke="#bcbfe0" stroke-dasharray="3 6"/><path d="M175 76 72 52m103 24 103-24M175 76l-64 40m64-40 64 40M175 76V22" stroke="#bcbfe0"/><circle cx="175" cy="76" r="25" fill="#4e5595"/><path d="M181 63a13 13 0 1 0 6 22 15 15 0 0 1-6-22Z" fill="#ececf7"/><g fill="#f8f8fd" stroke="#929ac8"><circle cx="72" cy="52" r="13"/><circle cx="278" cy="52" r="13"/><circle cx="111" cy="116" r="13"/><circle cx="239" cy="116" r="13"/><circle cx="175" cy="22" r="13"/></g><g fill="#646da2"><circle cx="72" cy="52" r="4"/><circle cx="278" cy="52" r="4"/><circle cx="111" cy="116" r="4"/><circle cx="239" cy="116" r="4"/><circle cx="175" cy="22" r="4"/></g></svg>',
  bridge: '<svg viewBox="0 0 350 140" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M26 105h298M30 119h290" stroke="#b4c7b8"/><path d="M55 99V75Q175-22 295 75v24h-28Q175-16 83 99Z" fill="#c3d3c5" stroke="#6d8b74" stroke-width="1.5"/><path d="M58 73Q175-22 292 73" stroke="#315440" stroke-width="3"/><path d="M112 42v34m42-52v24m42-24v25m42-6v34" stroke="#7c9b82"/><path d="M32 99h286" stroke="#6d8b74" stroke-dasharray="2 5"/><circle cx="55" cy="75" r="4" fill="#2859e8"/><circle cx="175" cy="25" r="4" fill="#2859e8"/><circle cx="295" cy="75" r="4" fill="#2859e8"/></svg>',
  // 2–2–1 网络：前向连接在上，梯度沿下方虚线回到隐藏层。
  mlp: '<svg viewBox="0 0 420 152" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="#c9a2b5" stroke-width="1.8"><path d="M68 52 173 46M68 62 173 122M68 110 173 50M68 120 173 126M219 50 316 80M219 122 316 92"/></g><g fill="#fdf8fa" stroke="#b2839a" stroke-width="1.7"><circle cx="46" cy="56" r="22"/><circle cx="46" cy="116" r="22"/><circle cx="196" cy="46" r="23"/><circle cx="196" cy="126" r="23"/></g><circle cx="340" cy="86" r="24" fill="#7b4a63"/><g font-family="Arial,sans-serif" font-size="15" text-anchor="middle" fill="#7b4a63"><text x="46" y="61">x₁</text><text x="46" y="121">x₂</text><text x="196" y="51">h₁</text><text x="196" y="131">h₂</text></g><text x="340" y="91" font-family="Arial,sans-serif" font-size="15" text-anchor="middle" fill="#fdf6f9">ŷ</text><text x="196" y="16" font-family="Arial,sans-serif" font-size="11" text-anchor="middle" fill="#8c6277">sigmoid</text><text x="120" y="34" font-family="Arial,sans-serif" font-size="11" text-anchor="middle" fill="#8c6277">W</text><text x="266" y="52" font-family="Arial,sans-serif" font-size="11" text-anchor="middle" fill="#8c6277">v</text><path d="M338 110C338 136 290 142 232 133" stroke="#a9738d" stroke-width="1.4" stroke-dasharray="3 4"/><path d="m240 129-8 4 8 4" stroke="#a9738d" stroke-width="1.4"/></svg>',
};
document.title = content.title;
$("meta[name='description']").content = content.description;
$("meta[property='og:title']").content = content.title;
$("meta[property='og:description']").content = content.description;
document.querySelectorAll('[data-name]').forEach(node => { node.textContent = content.name; });
$('.brand').setAttribute('aria-label', `${content.name}，返回顶部`);
text('#contact-heading', content.contactHeading);
text('#contact-text', content.contactText);
text('#year', new Date().getFullYear());
text('#email-link', content.email);
$('#email-link').href = $('#send-email').href = `mailto:${content.email}`;

const projectTheme = project => (project.coverImage || Object.hasOwn(drawings, project.visual)) ? project.visual : 'fire';
const volume = number => String(number).padStart(2, '0');

function comparisonFigure() {
  const figure = element('figure');
  const caption = element('figcaption');
  const viewport = element('div', 'comparison-image');
  const image = element('img');
  image.width = 1535;
  image.height = 821;
  image.loading = 'lazy';
  image.decoding = 'async';
  const message = element('span', 'comparison-image-message');
  message.setAttribute('role', 'status');
  viewport.append(image, message);
  figure.append(caption, viewport);
  let request = 0;

  function show({ label, image: source, alt }) {
    if (image.getAttribute('src') === source && viewport.dataset.state !== 'error') return;
    const current = ++request;
    caption.textContent = label;
    image.alt = alt;
    viewport.dataset.state = 'loading';
    message.textContent = label + '加载中…';
    message.hidden = false;
    image.src = source;
    image.decode().then(() => {
      if (current !== request) return;
      viewport.dataset.state = 'ready';
      message.hidden = true;
    }, () => {
      if (current !== request) return;
      viewport.dataset.state = 'error';
      message.textContent = label + '暂时无法加载';
    });
  }

  return { figure, viewport, show };
}

function paintingComparison(feature, visual) {
  const original = { id: 'original', label: '原图', image: feature.originalImage, alt: feature.originalAlt };
  const pictures = [original, ...feature.states];
  const left = comparisonFigure();
  const right = comparisonFigure();
  const divider = element('span', 'comparison-divider');
  divider.setAttribute('aria-hidden', 'true');
  left.viewport.append(divider);
  visual.classList.add('painting-comparison');
  visual.append(left.figure, right.figure);

  const tools = element('div', 'comparison-tools');
  const label = element('label', 'comparison-source', '左侧对照图');
  const source = element('select');
  pictures.forEach(({ id, label }) => source.add(new Option(label, id)));
  label.append(source);
  tools.append(label);

  const sliderLabel = element('label', 'comparison-slider');
  const sliderText = element('span');
  const slider = element('input');
  slider.type = 'range';
  slider.min = '0';
  slider.max = '100';
  slider.value = '50';
  sliderLabel.append(sliderText, slider);

  let selected = feature.states[0];
  function show(state) {
    selected = state;
    if (source.value === selected.id) source.value = original.id;
    left.show(pictures.find(picture => picture.id === source.value));
    right.show(selected);
    updateSlider();
  }

  function updateSlider() {
    const percentage = Number(slider.value);
    const reference = source.selectedOptions[0].textContent;
    visual.style.setProperty('--comparison-split', percentage + '%');
    divider.hidden = percentage === 0 || percentage === 100;
    sliderText.textContent = reference + ' ' + percentage + '% · ' + selected.label + ' ' + (100 - percentage) + '%';
  }

  function addChoices(label, dataKey, entries) {
    const group = element('div', 'feature-controls');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', label);
    const buttons = entries.map(([, caption]) => {
      const button = element('button', 'feature-option', caption);
      button.type = 'button';
      return button;
    });
    function select(value) {
      visual.dataset[dataKey] = value;
      buttons.forEach((button, index) => button.setAttribute('aria-pressed', String(entries[index][0] === value)));
      if (dataKey === 'mode') sliderLabel.hidden = value !== 'slide';
    }
    entries.forEach(([value], index) => buttons[index].addEventListener('click', () => select(value)));
    group.append(...buttons);
    tools.append(group);
    select(entries[0][0]);
    return select;
  }

  const setMode = addChoices('对比方式', 'mode', [['parallel', '并排对比'], ['slide', '拖动对比']]);
  const setRegion = addChoices('放大区域', 'region', [['full', '整图'], ['face', '脸部'], ['hair', '发丝']]);
  slider.setAttribute('aria-label', '左侧图片显示比例');
  slider.addEventListener('input', updateSlider);
  source.addEventListener('change', () => show(selected));

  function inspect(region) {
    source.value = original.id;
    slider.value = '50';
    setMode('slide');
    setRegion(region);
  }

  return { tools, sliderLabel, show, inspect };
}

function renderFeature(project, index) {
  const { feature } = project;
  const states = feature.kind === 'xor'
    ? project.sections.find(section => section.key === 'xor-results').table.rows.map(row => ({
      label: `(${row[0].replace(' ', ', ')})`,
      text: `目标值为 ${row[1]}。以 0.5 为分类阈值，预测为 ${row[4]}。`,
      row
    }))
    : feature.states;
  const block = element('section', 'chapter-feature');
  const title = element('h2', 'feature-title', feature.title);
  title.id = `feature-title-${index}`;
  block.setAttribute('aria-labelledby', title.id);
  const header = element('header', 'feature-header');
  header.append(element('p', 'feature-label', feature.label), title);
  const controls = element('div', 'feature-controls');
  controls.setAttribute('role', 'group');
  controls.setAttribute('aria-label', feature.originalImage ? '切换画风' : '切换演示');
  const stage = element('div', 'feature-stage');
  stage.id = `feature-stage-${index}`;
  const visual = element('div', 'feature-visual');
  const note = element('p', 'feature-note');
  note.setAttribute('aria-live', 'polite');
  const comparison = feature.originalImage ? paintingComparison(feature, visual) : null;
  if (comparison) stage.append(comparison.tools);
  stage.append(visual);
  if (comparison) stage.append(comparison.sliderLabel);
  stage.append(note);
  const buttons = states.map(state => {
    const button = element('button', 'feature-option', state.label);
    button.type = 'button';
    button.setAttribute('aria-controls', stage.id);
    return button;
  });
  function show(position) {
    buttons.forEach((button, key) => {
      button.setAttribute('aria-pressed', String(key === position));
    });
    const state = states[position];
    if (comparison) comparison.show(state);
    else visual.replaceChildren(renderChapterVisual(feature.kind, position, state));
    note.textContent = state.text;
  }
  buttons.forEach((button, position) => {
    button.addEventListener('click', () => show(position));
    button.addEventListener('keydown', event => {
      const direction = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
      if (!direction) return;
      event.preventDefault();
      const target = (position + direction + states.length) % states.length;
      show(target);
      buttons[target].focus();
    });
  });
  controls.append(...buttons);
  block.append(header, controls, stage);
  show(0);
  const inspect = comparison ? ({ style, region }) => {
    const position = states.findIndex(state => state.id === style);
    comparison.inspect(region);
    show(position);
    buttons[position].focus({ preventScroll: true });
    block.scrollIntoView({ behavior: 'instant', block: 'start' });
  } : null;
  return { block, inspect };
}

function renderResultFigure(section) {
  const figure = element('figure', 'detail-figure chapter-evidence');
  const link = element('a', 'figure-link');
  link.href = section.image;
  link.target = '_blank';
  link.rel = 'noopener';
  const image = element('img');
  image.src = section.image;
  image.alt = section.imageAlt || '';
  image.decoding = 'async';
  link.append(image);
  figure.append(link);
  if (section.figureCaption) figure.append(element('figcaption', '', section.figureCaption));
  return figure;
}

function renderProjects(projects) {
  const fragment = document.createDocumentFragment();
  projects.forEach((project, index) => {
    const theme = projectTheme(project);
    const article = element('article', `project theme-${theme}`);
    article.id = project.id;
    article.hidden = true;
    const headingId = `project-heading-${index}`;
    article.setAttribute('aria-labelledby', headingId);
    if (project.visual === 'painting') {
      article.classList.add('paint');
      article.innerHTML = '<h1 class="project-title" tabindex="-1">AI 绘画大师</h1><p role="status">正在打开作品…</p>';
      article.removeAttribute('aria-labelledby');
      article.setAttribute('aria-label', project.title);
      fragment.append(article);
      return;
    }
    const intro = element('div', 'project-intro');
    const metadata = element('div', 'project-meta');
    metadata.append(element('span','project-number',`CH. ${volume(index + 1)}`),element('span','project-category',project.category));
    const heading = element('h1', 'project-title', displayTitle(project.title));
    heading.id = headingId;
    heading.tabIndex = -1;
    intro.append(metadata, heading);
    if (project.feature) intro.append(element('p', 'chapter-question', project.feature.question));

    const agent = element('div','project-agent');
    agent.append(element('span','agent-caption','协作 Agent'),element('span','agent-badge',project.agent));
    intro.append(agent);

    const facts = element('div', 'project-facts');
    [['协作任务',project.collaboration],['项目成果',outcomes[project.id] || project.outcome]].forEach(([label,value],i) => {
      const fact = element('div',i ? 'fact outcome' : 'fact');
      fact.append(element('h2','fact-label',label),element('p','',value));
      facts.append(fact);
    });

    const details = element('details','project-details');
    const summary = element('summary','');
    const action = element('span','detail-action','展开技术细节');
    summary.setAttribute('aria-label',`${project.title}：展开项目详情`);
    const icon = element('span','detail-icon','+');
    icon.setAttribute('aria-hidden','true');
    summary.append(action,icon);
    details.append(summary);
    const sections = element('div','detail-sections');
    const caseSections = project.sections.some(section => section.visible) ? element('div', 'chapter-case') : null;
    const tags = element('ul','project-tags');
    tags.setAttribute('aria-label','项目技术');
    project.technologies.forEach(tag=>tags.append(element('li','',tag)));
    sections.append(tags);
    const evidence = project.sections.find(section => section.highlight && section.image);
    const demo = project.feature ? renderFeature(project, index) : null;
    project.sections.forEach(section => {
      if (section === evidence || ['任务目标', 'Agent 协作'].includes(section.title)) return;
      const block = element('div','detail-section');
      block.append(element('h2','',section.title));
      const paragraphs = Array.isArray(section.text) ? section.text : [section.text];
      paragraphs.filter(Boolean).forEach(paragraph => block.append(element('p', '', paragraph)));
      if(section.items || section.steps) {
        const list=section.steps ? element('ol', 'case-steps') : element('ul');
        (section.steps || section.items).forEach(value=>list.append(element('li','',value)));
        block.append(list);
      }
      if (section.observations) {
        const list = element('ul');
        section.observations.forEach(observation => {
          const item = element('li', '', observation.text);
          const button = element('button', 'case-detail-button', '查看细节');
          button.type = 'button';
          const style = project.feature.states.find(state => state.id === observation.style);
          button.setAttribute('aria-label', '查看' + style.label + '细节');
          button.addEventListener('click', () => demo.inspect(observation));
          item.append(' ', button);
          list.append(item);
        });
        block.append(list);
      }
      if (section.links) {
        const list = element('ul', 'case-source-links');
        section.links.forEach(([label, href]) => {
          const link = element('a', '', label);
          link.href = href;
          const item = element('li');
          item.append(link);
          list.append(item);
        });
        block.append(list);
      }
      if(section.table) {
        const head=element('tr','');
        section.table.head.forEach(value=>head.append(element('th','',value)));
        const thead=element('thead','');
        thead.append(head);
        const tbody=element('tbody','');
        section.table.rows.forEach(row=>{
          const tr=element('tr','');
          row.forEach(value=>tr.append(element('td','',value)));
          tbody.append(tr);
        });
        const table=element('table','detail-table');
        table.append(thead,tbody);
        const wrap=element('div','table-wrap');
        wrap.append(table);
        block.append(wrap);
      }
      if(section.code) {
        const pre=element('pre','detail-code');
        pre.append(element('code','',section.code));
        block.append(pre);
      }
      if(section.image) block.append(renderResultFigure(section));
      if(section.figure && drawings[section.figure]) {
        const figure=element('figure','detail-figure');
        const art=element('div','figure-art');
        art.setAttribute('aria-hidden','true');
        art.innerHTML=drawings[section.figure];
        figure.append(art);
        if(section.figureCaption) figure.append(element('figcaption','',section.figureCaption));
        block.append(figure);
      }
      (section.visible ? caseSections : sections).append(block);
    });
    details.append(sections);
    details.addEventListener('toggle',()=>{
      action.textContent=details.open?'收起技术细节':'展开技术细节';
      summary.setAttribute('aria-label',`${project.title}：${details.open?'收起':'展开'}项目详情`);
      icon.textContent=details.open?'−':'+';
    });
    intro.append(facts);
    if (demo) {
      const spread = element('div','spread');
      spread.append(intro, demo.block);
      article.append(spread);
    } else article.append(intro);
    if (caseSections) article.append(caseSections);
    if (evidence) article.append(renderResultFigure(evidence));
    article.append(details);
    fragment.append(article);
  });
  $('#project-list').replaceChildren(fragment);
  return [...$('#project-list').children];
}

function setupBookshelf(projects, chapters) {
  const shelf = $('#projects');
  const catalogue = $('#catalogue');
  text('#amount', volume(projects.length) + ' 册');
  const shelfView = $('#shelf-view');
  const indexView = $('#index-view');
  function toggleIndex(active) {
    catalogue.hidden = !active;
    $('#shelf-layout').hidden = active;
    shelfView.setAttribute('aria-pressed',String(!active));
    indexView.setAttribute('aria-pressed',String(active));
    if (!active && selected >= 0) select(selected,true);
  }
  shelfView.onclick = () => toggleIndex(false);
  indexView.onclick = () => toggleIndex(true);
  projects.forEach((project, index) => {
    const row = element('a','entry theme-' + projectTheme(project));
    row.href = '#' + project.id;
    row.append(element('span','seq', volume(index+1)),element('strong','entry-title',project.title),element('span','entry-agent',project.agent),element('span','entry-note',outcomes[project.id] || project.outcome),element('span','entry-open','↗'));
    catalogue.append(row);
  });
  const reader = $('#reader');
  const scroll = $('.shelf-scroll');
  const bookList = $('#shelf-books');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const read = $('#preview-read');
  let selected = -1;
  let hoverTimer;
  let hoverBook;
  let touchInput = false;
  const books = projects.map((project, index) => {
    const title = project.previewTitle || project.title;
    const button = element('button', `shelf-book theme-${projectTheme(project)}`);
    button.type = 'button';
    button.setAttribute('aria-label', `${volume(index + 1)} · ${project.title}`);
    const book = element('span', 'book-object');
    book.setAttribute('aria-hidden', 'true');
    const spine = element('span', 'book-spine');
    spine.append(element('span', 'book-number', volume(index + 1)), element('span', 'spine-title', title));
    const cover = element('span', 'book-cover');
    const art = element('span', 'cover-art');
    if (project.coverImage) {
      const image = element('img');
      image.src = project.coverImage;
      image.alt = '';
      art.append(image);
    } else {
      art.innerHTML = poster(project.visual);
    }
    cover.append(element('span', 'book-number', `VOL. ${volume(index + 1)}`), element('strong', 'cover-title', title), art, element('span', 'cover-agent', project.agent));
    spine.append(element('span','spine-stamp','XY'));
    book.append(spine, cover, element('span', 'book-pages'));
    button.append(book);
    button.addEventListener('pointerdown', event => {
      touchInput = event.pointerType === 'touch' || event.pointerType === 'pen';
    });
    button.addEventListener('click', event => {
      clearTimeout(hoverTimer);
      const tap = event.pointerType === 'touch' || event.pointerType === 'pen' ||
        (!event.pointerType && event.detail > 0 && touchInput);
      if (tap && index !== selected) select(index, true);
      else location.hash = project.id;
    });
    button.addEventListener('keydown', event => {
      const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
      const target = direction ? (index + direction + books.length) % books.length
        : event.key === 'Home' ? 0 : event.key === 'End' ? books.length - 1 : null;
      if (target === null) return;
      event.preventDefault();
      select(target, true);
      books[target].focus({ preventScroll: true });
    });
    return button;
  });
  if (!books.length) {
    shelf.append(element('p', 'shelf-hint', '暂无项目。'));
    return;
  }
  bookList.replaceChildren(...books);
  $('#shelf-layout').hidden = false;
  let gesture;
  let suppressTap = false;
  bookList.addEventListener('pointerdown', event => {
    suppressTap = false;
    if (event.pointerType !== 'touch' || !event.isPrimary) return;
    clearTimeout(hoverTimer);
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, left: scroll.scrollLeft };
  });
  bookList.addEventListener('pointermove', event => {
    if (gesture?.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (!suppressTap && Math.abs(dx) > Math.max(9, Math.abs(dy) * 1.25)) {
      suppressTap = true;
      bookList.setPointerCapture(event.pointerId);
    }
    if (suppressTap) scroll.scrollLeft = gesture.left - dx;
  });
  function finishSwipe(event) {
    if (gesture?.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    gesture = null;
    if (!suppressTap) {
      // Some mobile browsers discard the first click while scroll settles.
      const index = books.indexOf(event.target.closest('.shelf-book'));
      if (event.type !== 'pointerup' || index < 0 || Math.hypot(dx, dy) > 9) return;
      suppressTap = true;
      if (index === selected) location.hash = projects[index].id;
      else select(index, true);
      return;
    }
    const step = event.type === 'pointerup' && Math.abs(dx) >= 34 ? -Math.sign(dx) : 0;
    select(Math.max(0, Math.min(books.length - 1, selected + step)), true);
  }
  bookList.addEventListener('pointerup', finishSwipe);
  bookList.addEventListener('pointercancel', finishSwipe);
  bookList.addEventListener('click', event => {
    if (suppressTap && event.detail) event.stopPropagation();
  }, true);
  bookList.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') return;
    const book = event.target.closest('.shelf-book');
    if (book === hoverBook) return;
    clearTimeout(hoverTimer);
    hoverBook = book;
    const index = books.indexOf(book);
    if (index >= 0 && index !== selected) hoverTimer = setTimeout(() => select(index), 120);
  });
  bookList.addEventListener('pointerleave', () => {
    clearTimeout(hoverTimer);
    hoverBook = null;
  });
  const counter = index => `${volume(index + 1)} / ${volume(books.length)}`;

  function select(index, reveal = false) {
    clearTimeout(hoverTimer);
    if (index !== selected) {
      selected = index;
      const project = projects[index];
      books.forEach((book, position) => {
        book.setAttribute('aria-pressed', String(position === index));
        book.dataset.position = position < index ? 'before' : position > index ? 'after' : 'selected';
      });
      text('#shelf-count', counter(index));
      $('.materials').replaceChildren(...project.technologies.slice(0, 3).map(tech => element('span','',tech)));
      if (!motion.matches) $('.shelf-preview').animate([{transform:'translateY(4px)',opacity:.78},{transform:'translateY(0)',opacity:1}],{duration:205,easing:'ease-out'});
      text('#preview-caption', `VOL. ${volume(index + 1)}　/　${project.category}`);
      text('#preview-title', displayTitle(project.title));
      text('#preview-agent', `协作 Agent · ${project.agent}`);
      text('#preview-result', outcomes[project.id] || project.outcome);
      text('#shelf-status', `已选中 ${project.title}，${counter(index)}`);
      read.href = `#${project.id}`;
    }
    if (reveal && !shelf.hidden && !$('#shelf-layout').hidden) {
      if (scroll.scrollWidth > scroll.clientWidth) {
        const unit = parseFloat(getComputedStyle(books[index]).height) / 40;
        const center = (20 + index * 11.25) * unit;
        scroll.scrollTo({left:center - scroll.clientWidth / 2,behavior:motion.matches ? 'instant' : 'smooth'});
      }
    }
  }
  for (const [selector, direction] of [['#shelf-prev', -1], ['#shelf-next', 1]]) {
    const control = $(selector);
    control.disabled = books.length < 2;
    control.addEventListener('click', () => select((selected + direction + books.length) % books.length, true));
  }
  function chapterLink(selector, project, label) {
    const link = $(selector);
    link.hidden = !project;
    if (project) {
      link.href = `#${project.id}`;
      link.textContent = `${label} · ${project.previewTitle || project.title}`;
    }
  }
  function route(fromHashChange = false) {
    const previous = selected;
    const hash = location.hash;
    const index = projects.findIndex(project => `#${project.id}` === hash);
    clearTimeout(hoverTimer);
    shelf.hidden = index >= 0;
    reader.hidden = index < 0;
    chapters.forEach((chapter, position) => { chapter.hidden = position !== index; });
    const shelfLink = $('.site-header a[href="#projects"]');
    if (index < 0 && (!hash || hash === '#projects')) shelfLink.setAttribute('aria-current', 'location');
    else shelfLink.removeAttribute('aria-current');
    if (index >= 0) {
      select(index);
      if (fromHashChange && !motion.matches) {
        const offset = index === previous ? '0, 12px' : index < previous ? '-16px, 0' : '16px, 0';
        chapters[index].animate([
          {opacity:.25, transform:`translate(${offset})`},
          {opacity:1, transform:'translate(0, 0)'}
        ], {duration:280, easing:'cubic-bezier(.2,.7,.25,1)'});
      }
      chapterLink('#chapter-prev', projects[index - 1], '← 上一章');
      chapterLink('#chapter-next', projects[index + 1], '下一章 →');
      const chapter = chapters[index];
      if (chapter.classList.contains('paint') && !chapter.dataset.mounted) {
        chapter.dataset.mounted = 'loading';
        import('./painting.js?v=18').then(({ paintingChapter }) => {
          paintingChapter(chapter, feature => renderFeature({feature}, index));
          chapter.dataset.mounted = 'ready';
          if (!chapter.hidden) chapter.querySelector('.project-title').focus({preventScroll:true});
        }).catch(error => {
          console.error(error);
          chapter.innerHTML = '<h1 class="project-title" tabindex="-1">AI 绘画大师</h1><p>作品加载失败，请刷新页面重试。</p>';
          delete chapter.dataset.mounted;
        });
      }
      chapter.querySelector('.project-title').focus({ preventScroll: true });
      window.scrollTo({top:0,behavior:'instant'});
    } else if (hash === '#projects') {
      select(selected, true);
      $('#shelf-heading').focus({ preventScroll: true });
      window.scrollTo({top:0,behavior:'instant'});
    } else if (fromHashChange) {
      if (!hash || hash === '#top') select(selected, true);
      document.getElementById(hash.slice(1) || 'top')?.scrollIntoView({ behavior: 'instant' });
    }
  }
  select(0);
  route();
  window.addEventListener('hashchange', () => route(true));
}

setupBookshelf(content.projects, renderProjects(content.projects));
$('#copy-email').addEventListener('click', async () => {
  const button = $('#copy-email');
  try {
    if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(content.email);
    else {
      const input = element('textarea', 'clipboard-input', content.email);
      input.setAttribute('readonly', '');
      document.body.append(input);
      let copied;
      try { input.select(); copied = document.execCommand('copy'); }
      finally { input.remove(); button.focus({preventScroll:true}); }
      if (!copied) throw new Error('Copy unavailable');
    }
    text('#copy-status', '邮箱已复制，期待你的来信。');
  } catch { text('#copy-status', '暂时无法自动复制，请长按或选中上方邮箱复制。'); }
});
