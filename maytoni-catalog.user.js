// ==UserScript==
// @name         Maytoni — быстрый каталог
// @namespace    https://github.com/dykomenko/maytoni-catalog
// @version      1.0.0
// @description  Категории, поиск и фильтры Maytoni в компактном интерфейсе.
// @match        https://maytoni.ru/*
// @grant        none
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/dykomenko/maytoni-catalog/main/maytoni-catalog.user.js
// @downloadURL  https://raw.githubusercontent.com/dykomenko/maytoni-catalog/main/maytoni-catalog.user.js
// ==/UserScript==

(() => {
  'use strict';

  const rootPath = '/catalog/';
  const normalize = value => String(value ?? '').toLocaleLowerCase('ru').replaceAll('ё', 'е');
  const sameOrigin = (value, prefix) => {
    try {
      const url = new URL(value, location.origin);
      return url.origin === location.origin && url.pathname.startsWith(prefix) ? url : null;
    } catch {
      return null;
    }
  };
  const make = (tag, text, attrs = {}) => {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    return node;
  };
  const preferences = {
    get(key) {
      try { return localStorage.getItem('maytoni-fast:' + key); } catch { return null; }
    },
    set(key, value) {
      try { localStorage.setItem('maytoni-fast:' + key, value); } catch { /* Storage is optional. */ }
    }
  };

  const host = make('maytoni-fast-catalog');
  const ui = host.attachShadow({ mode: 'open' });
  ui.innerHTML = `
    <style>
      :host{all:initial;color-scheme:light}
      *{box-sizing:border-box}
      button,input,select{font:inherit;color:inherit}
      button,select,summary{cursor:pointer}
      a{color:inherit;text-decoration:none}
      a:hover{text-decoration:underline;text-underline-offset:3px}
      :focus-visible{outline:2px solid #944524;outline-offset:3px}
      [hidden]{display:none!important}
      button,input,select,.button{border:1px solid #d5cec2;background:#fffdf9;border-radius:6px;padding:8px 11px;min-height:38px}
      button:hover,.button:hover{background:#eee5d9;text-decoration:none}
      button:disabled{opacity:.55;cursor:default}
      .launch{position:fixed;z-index:2147483647;bottom:18px;left:18px;background:#28221c;color:white;font:600 14px system-ui;box-shadow:0 3px 14px #0003}
      .launch:hover{background:#46382c}
      dialog{--paper:#f8f5ef;--ink:#28221c;--muted:#665d52;--line:#ded7cc;position:fixed;inset:0;width:100%;height:100%;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:var(--paper);color:var(--ink);font:14px/1.45 system-ui,sans-serif}
      dialog[open]{display:flex;flex-direction:column}
      header{display:grid;grid-template-columns:220px minmax(0,1fr) max-content;gap:18px;align-items:center;padding:12px 24px;border-bottom:1px solid var(--line);background:#fffdf9}
      .brand{font:600 23px Georgia,serif;text-align:left;background:none;border:0;padding:0}
      header form{display:flex;gap:6px;max-width:760px;width:100%;justify-self:center}
      header input{flex:1;min-width:0}
      .primary{background:#794126;color:white;border-color:#794126}
      .primary:hover{background:#5e321d}
      .layout{display:grid;grid-template-columns:minmax(210px,258px) minmax(0,1fr);flex:1;min-height:0}
      aside{padding:18px 14px;overflow:auto;border-right:1px solid var(--line);background:#f0eae0}
      aside input{width:100%;margin-bottom:10px}
      nav a{display:block;border-radius:5px;padding:6px 8px;overflow-wrap:anywhere}
      nav a:hover,nav a[aria-current]{background:#e5d5c3}
      nav a[aria-current]{font-weight:680}
      nav details{margin:4px 0}
      nav summary{padding:6px 2px;color:var(--muted)}
      nav summary a{display:inline;padding:4px}
      nav details>div{padding-left:12px;border-left:1px solid #d9cdbd;margin-left:8px}
      main{overflow:auto;padding:24px clamp(14px,3vw,44px) 36px;min-height:0}
      main>*{max-width:1550px;margin-inline:auto}
      .crumbs,.status,.sku{color:var(--muted);font-size:13px}
      .crumbs{display:flex;flex-wrap:wrap;gap:8px}
      h1{font:500 clamp(26px,3.8vw,46px)/1.12 Georgia,serif;margin-block:8px 16px}
      .toolbar,.pager,.chips{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
      .toolbar{padding-bottom:12px;border-bottom:1px solid var(--line)}
      .toolbar label{display:flex;align-items:center;gap:6px}
      .chips{margin-top:12px}
      .chips:empty{display:none}
      .status{margin-block:12px}
      .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,190px),1fr));gap:14px}
      article{min-width:0;border:1px solid var(--line);border-radius:8px;background:#fffdf9;overflow:hidden}
      .photo{display:grid;place-items:center;aspect-ratio:1;background:#fff;border-bottom:1px solid #eee8df;color:var(--muted)}
      .photo img{width:100%;height:100%;object-fit:contain;min-height:0;padding:8px}
      .info{padding:11px;display:grid;gap:7px}.info select{width:100%;min-width:0}
      .name{font-weight:620;overflow-wrap:anywhere}
      .sku{display:flex;align-items:center;flex-wrap:wrap;gap:6px;overflow-wrap:anywhere}
      .sku button{font-size:12px;padding:3px 6px;min-height:26px}
      .price{font-weight:700}
      .pager{justify-content:center;margin-top:22px}
      .pager input{width:75px}
      #facets{margin-top:12px;padding:12px;border:1px solid var(--line);border-radius:8px;background:#fffdf9}
      #facets>summary{font-weight:650}
      #filterFields{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,215px),1fr));gap:8px;margin:12px 0}
      #filterFields details{padding:8px;border:1px solid var(--line);border-radius:6px;align-self:start}
      .choices{max-height:200px;overflow:auto;margin-top:5px}
      .choices label{display:flex;align-items:center;gap:6px;padding:3px 0}
      .choices input[type=checkbox]{min-height:0}
      .choices input[type=number]{width:100%;margin-block:4px}
      #navToggle,#navClose{display:none}
      @media(max-width:750px){
        header{grid-template-columns:1fr auto;gap:6px 10px;padding:8px 12px}
        header form{grid-row:2;grid-column:1/-1}
        .layout{grid-template-columns:minmax(0,1fr);position:relative}
        aside{position:absolute;inset:0 auto 0 0;width:min(87vw,310px);z-index:2;box-shadow:8px 0 20px #0002}
        aside:not([data-open]){display:none}
        #navToggle,#navClose{display:inline-block} #navClose{margin-bottom:10px}
        .grid{grid-template-columns:repeat(auto-fill,minmax(min(100%,145px),1fr));gap:8px}
      }
    </style>
    <button class="launch" type="button">Быстрый каталог</button>
    <dialog aria-labelledby="heading">
      <header>
        <button class="brand" type="button">Maytoni · каталог</button>
        <form id="search" role="search">
          <input type="search" aria-label="Поиск по всему каталогу" placeholder="Название, серия или артикул" autocomplete="off">
          <button class="primary">Найти</button>
        </form>
        <button id="original" type="button" title="Закрыть быстрый каталог (Esc)">Оригинал</button>
      </header>
      <div class="layout">
        <aside id="categoryPanel"><button type="button" id="navClose">Закрыть разделы</button>
          <input id="categorySearch" type="search" placeholder="Найти раздел" aria-label="Найти раздел">
          <nav id="categories" aria-label="Категории"></nav>
        </aside>
        <main>
          <div class="crumbs" aria-label="Путь к разделу"></div>
          <h1 id="heading">Каталог</h1>
          <div class="toolbar">
            <button type="button" id="navToggle" aria-controls="categoryPanel" aria-expanded="false">Разделы</button>
            <label id="sortLabel">Сортировка <select id="sort">
              <option value="">По умолчанию</option><option value="asc">Сначала дешевле</option><option value="desc">Сначала дороже</option>
            </select></label>
            <label>Цены <select id="currency" aria-label="Валюта цен">
              <option value="price">RUB</option><option value="price_by">BYN</option><option value="price_kz">KZT</option><option value="price_amd">AMD</option>
            </select></label>
          </div>
          <details id="facets" hidden>
            <summary>Фильтры</summary>
            <form id="filterForm">
              <div id="filterFields"></div>
              <button class="primary">Применить</button>
              <button type="button" id="reset">Сбросить</button>
            </form>
          </details>
          <div class="chips"></div>
          <div class="status" role="status"></div>
          <div class="grid"></div>
          <div class="pager"></div>
        </main>
      </div>
    </dialog>`;
  document.body.append(host);

  const get = selector => ui.querySelector(selector);
  const dialog = get('dialog');
  const main = get('main');
  const search = get('#search input');
  const categorySearch = get('#categorySearch');
  const currency = get('#currency');
  const cache = new Map();
  const categoriesByPath = new Map();
  const expanded = new Set();
  let menu;
  let activeRequest;
  let visibleProducts = [];
  let inputTimer;
  let current = new URL(location.href);
  if (!isCatalog(current)) current = new URL(rootPath, location.origin);
  currency.value = preferences.get('currency') || 'price';
  if (!currency.value) currency.value = 'price';

  function isCatalog(url) {
    return url.pathname === '/catalog' || url.pathname.startsWith(rootPath) || /^\/search\/?$/.test(url.pathname);
  }

  async function api(endpoint, params, signal) {
    const url = new URL('/api/' + endpoint + '/', location.origin);
    url.search = params;
    const key = url.href;
    const cached = cache.get(key);
    if (cached && Date.now() - cached.time < 120000) return cached.data;
    const response = await fetch(url, { signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15000)]) : AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const result = await response.json();
    if (!result.success || !result.data) throw new Error('Нет данных');
    cache.delete(key);
    cache.set(key, { time: Date.now(), data: result.data });
    if (cache.size > 24) cache.delete(cache.keys().next().value);
    return result.data;
  }

  function internalLink(title, value) {
    const url = sameOrigin(value, rootPath);
    if (!url) return make('span', title);
    const link = make('a', title, { href: url.href });
    if (current.pathname === url.pathname) link.setAttribute('aria-current', 'page');
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      navigate(url);
      get('aside').removeAttribute('data-open');
      get('#navToggle').setAttribute('aria-expanded', 'false');
    });
    return link;
  }

  function rememberCategories(items) {
    for (const item of items) {
      const url = sameOrigin(item.link, rootPath);
      if (url) categoriesByPath.set(url.pathname, item.title);
      rememberCategories(item.items || []);
    }
  }

  function renderMenu() {
    const filter = normalize(categorySearch.value.trim());
    const nav = get('#categories');
    nav.replaceChildren(internalLink('Все товары', rootPath));
    if (!menu) return;

    function branch(item, inheritedMatch = false) {
      const url = sameOrigin(item.link, rootPath);
      const path = url?.pathname || '';
      const match = inheritedMatch || normalize(item.title).includes(filter);
      const children = (item.items || []).map(child => branch(child, match)).filter(Boolean);
      if (!match && !children.length) return null;
      const link = internalLink(item.title, item.link);
      if (!children.length) return link;
      const details = make('details');
      details.open = Boolean(filter) || expanded.has(path) || Boolean(path && current.pathname.startsWith(path));
      const summary = make('summary');
      summary.append(link);
      const list = make('div');
      list.append(...children);
      details.append(summary, list);
      summary.addEventListener('click', event => {
        if (event.target !== summary || filter) return;
        if (details.open) expanded.delete(path);
        else expanded.add(path);
      });
      return details;
    }

    const branches = menu.map(item => branch(item)).filter(Boolean);
    nav.append(...branches);
    if (!branches.length) nav.append(make('p', 'Разделы не найдены'));
  }

  async function loadMenu() {
    if (menu) return;
    try {
      menu = await api('menu/catalog', '');
      rememberCategories(menu);
      renderMenu();
      if (!search.value && categoriesByPath.has(current.pathname)) {
        get('#heading').textContent = categoriesByPath.get(current.pathname);
      }
    } catch {
      const retry = make('button', 'Повторить загрузку разделов', { type: 'button' });
      retry.onclick = loadMenu;
      get('#categories').replaceChildren(internalLink('Все товары', rootPath), retry);
    }
  }

  function navigate(url, replace = false, focusHeading = false) {
    clearTimeout(inputTimer);
    get('#facets').open = false;
    current = new URL(url, location.origin);
    if (location.href !== current.href) history[replace ? 'replaceState' : 'pushState'](history.state, '', current);
    renderMenu();
    main.scrollTop = 0;
    load();
    if (focusHeading) {
      const heading = get('#heading');
      heading.tabIndex = -1;
      heading.focus();
    }
  }

  function pageUrl(page) {
    const url = new URL(current);
    if (page > 1) url.searchParams.set('page', page);
    else url.searchParams.delete('page');
    return url;
  }

  function searchNow(replace = false) {
    const value = search.value.trim();
    if (value && current.searchParams.get('q') === value && /^\/search\/?$/.test(current.pathname)) return;
    const url = new URL(value ? '/search' : rootPath, location.origin);
    if (value) url.searchParams.set('q', value);
    navigate(url, replace);
  }

  function renderFacets(fields, url) {
    const list = get('#filterFields');
    list.replaceChildren();
    const availableFields = (fields || []).filter(field => field.type === 'list' || field.type === 'range');
    get('#facets').hidden = !availableFields.length;
    for (const field of availableFields) {
      const group = make('details');
      const choices = make('div', null, { class: 'choices' });
      group.append(make('summary', field.title + (field.name === 'price' && field.unit ? ' · ' + field.unit : '')), choices);
      if (field.type === 'range') {
        for (const part of ['min', 'max']) {
          const label = make('label', part === 'min' ? 'От' : 'До');
          const name = 'filters[' + field.name + '][' + part + ']';
          const input = make('input', null, { type: 'number', name, step: 'any' });
          input.value = url.searchParams.get(name) ?? field.selected?.[part] ?? '';
          input.placeholder = String(field.available?.[part] ?? field.options?.[part] ?? '');
          label.append(input);
          choices.append(label);
        }
      } else {
        const name = 'filters[' + field.name + '][]';
        const selected = new Set([...Object.values(field.selected || {}), ...url.searchParams.getAll(name)].map(String));
        const available = new Set(Object.values(field.available || {}).map(String));
        for (const option of Object.values(field.options || {})) {
          if (!option || option.id == null) continue;
          const input = make('input', null, { type: 'checkbox', name, value: option.id });
          input.checked = selected.has(String(option.id));
          input.disabled = available.size > 0 && !available.has(String(option.id)) && !input.checked;
          const label = make('label');
          label.append(input, document.createTextNode(option.title));
          choices.append(label);
        }
      }
      group.open = Boolean(choices.querySelector('input:checked') || [...choices.querySelectorAll('input[type=number]')].some(input => input.value));
      list.append(group);
    }
    get('#facets summary').textContent = 'Фильтры' + (filterCount(url) ? ' · ' + filterCount(url) : '');
  }

  function filterCount(url) {
    return new Set([...url.searchParams.keys()].filter(key => key.startsWith('filters[')).map(key => key.split(']')[0])).size;
  }

  function withoutFilters() {
    const url = pageUrl(1);
    for (const key of [...url.searchParams.keys()]) if (key.startsWith('filters[')) url.searchParams.delete(key);
    return url;
  }

  function renderProducts() {
    const grid = get('.grid');
    grid.replaceChildren();
    for (const product of visibleProducts) {
      const variants = product.items || [];
      if (!variants.length) continue;
      const card = make('article');
      const photo = make('a', null, { class: 'photo', tabindex: '-1', 'aria-hidden': 'true' });
      const info = make('div', null, { class: 'info' });
      const name = make('a', null, { class: 'name' });
      const sku = make('div', null, { class: 'sku' });
      const code = make('span');
      const copy = make('button', 'Копировать', { type: 'button' });
      const price = make('div', null, { class: 'price' });
      const term = normalize(current.searchParams.get('q'));
      let selected = variants.find(item => term && normalize(item.sku) === term)
        || variants.find(item => item.id === product.main_id) || variants[0];

      function renderVariant() {
        const url = sameOrigin(selected.url, '/product/');
        for (const link of [name, photo]) {
          if (url) link.href = url.href;
          else link.removeAttribute('href');
        }
        name.textContent = selected.title || selected.sku || 'Товар';
        code.textContent = selected.sku || '';
        copy.hidden = !selected.sku;
        copy.textContent = 'Копировать';
        const value = selected[currency.value] || (selected.id === product.main_id ? product[currency.value] : null);
        price.textContent = value?.priceText || 'Цена не указана';
        photo.textContent = 'Без фото';
        const image = selected.images?.[0]?.['332'];
        if (typeof image === 'string') {
          const imageUrl = URL.canParse(image, location.origin) ? new URL(image, location.origin) : null;
          if (imageUrl?.protocol === 'https:' && (imageUrl.hostname === 'maytoni.ru' || imageUrl.hostname.endsWith('.maytoni.ru'))) {
            const img = make('img', null, { src: imageUrl.href, loading: 'lazy', decoding: 'async', alt: '' });
            img.onerror = () => { if (img.parentNode === photo) photo.textContent = 'Без фото'; };
            photo.replaceChildren(img);
          }
        }
      }

      copy.onclick = async () => {
        try {
          await navigator.clipboard.writeText(selected.sku);
          copy.textContent = 'Скопировано';
        } catch {
          copy.textContent = 'Не удалось скопировать';
        }
      };
      sku.append(code, copy);
      info.append(name, sku, price);
      if (variants.length > 1) {
        const select = make('select', null, { 'aria-label': 'Вариант товара' });
        variants.forEach((item, index) => select.append(make('option', item.sku || item.title, { value: index })));
        select.value = String(variants.indexOf(selected));
        select.onchange = () => { selected = variants[Number(select.value)]; renderVariant(); };
        info.append(select);
      }
      renderVariant();
      card.append(photo, info);
      grid.append(card);
    }
  }

  function renderPager(pagination) {
    const pager = get('.pager');
    pager.replaceChildren();
    if (!(pagination?.total_pages > 1)) return;
    const { page, total_pages: last } = pagination;
    const prev = make('button', '← Назад', { type: 'button' });
    const next = make('button', 'Дальше →', { type: 'button' });
    prev.disabled = page <= 1;
    next.disabled = page >= last;
    prev.onclick = () => navigate(pageUrl(page - 1), false, true);
    next.onclick = () => navigate(pageUrl(page + 1), false, true);
    const form = make('form');
    const input = make('input', null, { type: 'number', min: 1, max: last, value: page, 'aria-label': 'Номер страницы', required: '' });
    form.append(input, document.createTextNode(' из ' + last));
    form.onsubmit = event => {
      event.preventDefault();
      navigate(pageUrl(Number(input.value)), false, true);
    };
    pager.append(prev, form, next);
  }

  async function load() {
    activeRequest?.abort();
    const request = new AbortController();
    activeRequest = request;
    const { signal } = request;
    const url = new URL(current);
    const searching = /^\/search\/?$/.test(url.pathname);
    const term = searching ? (url.searchParams.get('q') || '').trim() : '';
    search.value = term;
    const heading = get('#heading');
    const status = get('.status');
    heading.textContent = searching ? (term ? 'Поиск · ' + term : 'Поиск') : categoriesByPath.get(url.pathname) || 'Все товары';
    get('#sortLabel').hidden = searching;
    get('#sort').value = url.searchParams.get('sort') === 'price' ? url.searchParams.get('dir') || 'asc' : '';
    get('#facets').hidden = true;
    for (const selector of ['.grid', '.pager', '.chips', '.crumbs']) get(selector).replaceChildren();
    visibleProducts = [];
    if (searching && !term) {
      status.textContent = 'Введите название, серию или артикул.';
      return;
    }
    status.textContent = 'Загрузка…';
    try {
      const page = Math.max(1, Number.parseInt(url.searchParams.get('page'), 10) || 1);
      const params = new URLSearchParams({ page });
      if (searching) {
        params.set('term', term);
      } else {
        if (url.pathname !== rootPath && url.pathname !== '/catalog') {
          const category = await api('category', new URLSearchParams({ path: url.pathname.replace(/\/?$/, '/') }), signal);
          if (!category.id) throw new Error('Раздел не найден');
          params.set('category', category.id);
          if (category.seo_filter_id) params.set('seo_filter_id', category.seo_filter_id);
          for (const [key, values] of Object.entries(category.query?.filters || {})) {
            const name = 'filters[' + key + ']';
            for (const [index, value] of Object.entries(values || {})) {
              params.append(name + (Array.isArray(values) ? '[]' : '[' + index + ']'), value);
            }
          }
        }
        const keys = new Set([...url.searchParams.keys()].filter(key => key.startsWith('filters[') || key === 'sort' || key === 'dir'));
        for (const key of keys) {
          params.delete(key);
          for (const value of url.searchParams.getAll(key)) params.append(key, value);
        }
      }
      if (signal.aborted) return;
      const result = await api(searching ? 'search' : 'products', params, signal);
      if (signal.aborted) return;
      if (!Array.isArray(result.products)) throw new Error('Не удалось прочитать список товаров');
      visibleProducts = result.products;
      const crumbs = (result.breadcrumbs || []).filter(item => sameOrigin(item.link, rootPath));
      if (crumbs.length && crumbs.at(-1).link !== rootPath) heading.textContent = crumbs.at(-1).title;
      crumbs.slice(0, -1).forEach(item => get('.crumbs').append(internalLink(item.title, item.link), make('span', '›')));
      renderFacets(result.sidebar_filters, url);
      for (const item of result.seo_filters || []) {
        const link = internalLink(item.title, item.redirect || item.url);
        if (link.matches('a')) {
          link.className = 'button';
          get('.chips').append(link);
        }
      }
      const total = result.pagination?.total;
      status.textContent = visibleProducts.length ? (Number.isFinite(total) ? 'Найдено позиций: ' + new Intl.NumberFormat('ru').format(total) : 'Показано: ' + visibleProducts.length) : 'Ничего не найдено. Измените запрос или сбросьте фильтры.';
      renderProducts();
      renderPager(result.pagination);
    } catch (error) {
      if (signal.aborted) return;
      const retry = make('button', 'Повторить', { type: 'button' });
      retry.onclick = load;
      status.replaceChildren(document.createTextNode('Не удалось загрузить каталог. '), retry);
      console.warn('Maytoni catalog', error);
    }
  }

  function open() {
    if (dialog.open) return;
    dialog.showModal();
    preferences.set('mode', 'fast');
    renderMenu();
    loadMenu();
    load();
  }

  const original = get('#original');
  original.onclick = () => dialog.close();
  dialog.addEventListener('close', () => {
    clearTimeout(inputTimer);
    activeRequest?.abort();
    preferences.set('mode', 'original');
    get('.launch').focus();
    // The site router has its own state. Reload if only the userscript changed the URL.
    if (location.href !== originalUrl) location.reload();
  });
  const originalUrl = location.href;
  get('.launch').onclick = () => {
    if (!isCatalog(new URL(location.href))) {
      preferences.set('mode', 'fast');
      location.assign(rootPath);
      return;
    }
    current = new URL(location.href);
    open();
  };
  get('.brand').onclick = () => navigate(rootPath);
  get('#search').onsubmit = event => { event.preventDefault(); searchNow(); };
  search.oninput = () => {
    clearTimeout(inputTimer);
    if (search.value.trim().length >= 2 || !search.value.trim()) {
      inputTimer = setTimeout(() => searchNow(/^\/search\/?$/.test(current.pathname)), 350);
    }
  };
  categorySearch.oninput = renderMenu;
  get('#navToggle').onclick = event => {
    const open = get('aside').toggleAttribute('data-open');
    event.currentTarget.setAttribute('aria-expanded', String(open));
    if (open) categorySearch.focus();
  };
  get('#navClose').onclick = () => {
    get('aside').removeAttribute('data-open');
    get('#navToggle').setAttribute('aria-expanded', 'false');
    get('#navToggle').focus();
  };
  currency.onchange = () => { preferences.set('currency', currency.value); renderProducts(); };
  get('#sort').onchange = event => {
    const url = pageUrl(1);
    const direction = event.target.value;
    if (direction) {
      url.searchParams.set('sort', 'price');
      url.searchParams.set('dir', direction);
    } else {
      url.searchParams.delete('sort');
      url.searchParams.delete('dir');
    }
    navigate(url);
  };
  get('#filterForm').onsubmit = event => {
    event.preventDefault();
    const url = withoutFilters();
    for (const [key, value] of new FormData(event.currentTarget)) if (value !== '') url.searchParams.append(key, value);
    navigate(url);
  };
  get('#reset').onclick = () => navigate(withoutFilters());
  window.addEventListener('popstate', () => {
    const url = new URL(location.href);
    if (dialog.open && isCatalog(url)) navigate(url);
    else if (dialog.open) dialog.close();
  });
  window.addEventListener('keydown', event => {
    if (event.key !== '/' || event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.composedPath().some(node => node.matches?.('input,textarea,select,[contenteditable=true]'))) return;
    if (dialog.open) {
      event.preventDefault();
      search.focus();
    }
  });
  if (isCatalog(new URL(location.href)) && preferences.get('mode') !== 'original') open();
})();
