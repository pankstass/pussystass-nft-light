(function () {
  'use strict';

  // Safe localStorage wrapper (sandbox-safe)
  function lsGet(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v === null ? fallback : v;
    } catch (e) {
      return fallback;
    }
  }

  function lsSet(key, val) {
    try {
      localStorage.setItem(key, val);
    } catch (e) {
      // ignore in restricted iframes
    }
  }

  // Toast helper
  const toastEl = document.getElementById('toast');
  let toastTimer = null;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  // Copy text helper with fallback
  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (e) {
        // fallback below
      }
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) {
      return false;
    }
  }

  // 1. Theme Toggle
  const root = document.documentElement;
  const themeBtn = document.getElementById('theme-toggle');
  const savedTheme = lsGet('nftables-docs-theme', '');
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const initialTheme = savedTheme || (prefersDark ? 'dark' : 'light');

  function applyTheme(theme) {
    root.setAttribute('data-theme', theme);
    lsSet('nftables-docs-theme', theme);
    if (themeBtn) {
      themeBtn.textContent = theme === 'dark' ? 'Светлая' : 'Тёмная';
    }
  }

  applyTheme(initialTheme);
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const current = root.getAttribute('data-theme');
      applyTheme(current === 'dark' ? 'light' : 'dark');
    });
  }

  // 2. Mobile Sidebar Drawer
  const burgerBtn = document.getElementById('burger-btn');
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');

  function toggleSidebar(force) {
    if (!sidebar || !backdrop) return;
    const isOpen = typeof force === 'boolean' ? force : !sidebar.classList.contains('open');
    sidebar.classList.toggle('open', isOpen);
    backdrop.classList.toggle('open', isOpen);
    if (burgerBtn) burgerBtn.setAttribute('aria-expanded', String(isOpen));
  }

  if (burgerBtn) burgerBtn.addEventListener('click', () => toggleSidebar());
  if (backdrop) backdrop.addEventListener('click', () => toggleSidebar(false));

  document.querySelectorAll('.nav-link').forEach((link) => {
    link.addEventListener('click', () => {
      if (window.innerWidth <= 960) toggleSidebar(false);
    });
  });

  // 3. Syntax Highlighter for bash / nftables
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function highlightLine(line) {
    const trimmed = line.trim();
    if (trimmed.startsWith('#')) {
      return '<span class="tok-comment">' + escapeHtml(line) + '</span>';
    }

    const tokenRe = /('[^']*'|"[^"]*")|(\b(?:\d{1,3}\.){3}\d{1,3}(?:\/\d{1,2})?\b)|\b(accept)\b|\b(drop|reject)\b|\b(nft|flush|ruleset|add|insert|delete|list|table|chain|rule|handle|inet|filter|input|forward|output|type|hook|priority|policy|counter|ct|state|established|related|invalid|iifname|oifname|ip|saddr|daddr|tcp|udp|dport|icmp|systemctl|apt-get|rpm|ping|nc|ssh|curl|cat|printf|mkdir|chmod|dig|ldapsearch|smbclient)\b|(--?[a-zA-Z0-9-]+)/g;

    let res = '';
    let lastIndex = 0;
    let m;
    while ((m = tokenRe.exec(line)) !== null) {
      res += escapeHtml(line.slice(lastIndex, m.index));
      let cls = 'tok-cmd';
      if (m[1]) cls = 'tok-string';
      else if (m[2]) cls = 'tok-ip';
      else if (m[3]) cls = 'tok-accept';
      else if (m[4]) cls = 'tok-drop';
      else if (m[5]) cls = 'tok-cmd';
      else if (m[6]) cls = 'tok-flag';
      res += '<span class="' + cls + '">' + escapeHtml(m[0]) + '</span>';
      lastIndex = tokenRe.lastIndex;
    }
    res += escapeHtml(line.slice(lastIndex));
    return res;
  }

  function renderCode(elId, rawText) {
    const el = document.getElementById(elId);
    if (!el) return;
    el.setAttribute('data-raw', rawText);
    el.innerHTML = rawText.split('\n').map(highlightLine).join('\n');
  }

  document.querySelectorAll('pre.code-pre code').forEach((codeEl) => {
    const raw = codeEl.textContent;
    if (raw.trim()) {
      codeEl.setAttribute('data-raw', raw);
      codeEl.innerHTML = raw.split('\n').map(highlightLine).join('\n');
    }
  });

  // 4. Copy Buttons on Code Blocks
  document.querySelectorAll('.copy-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const block = btn.closest('.code-block');
      const codeEl = block ? block.querySelector('code') : null;
      if (!codeEl) return;
      const text = codeEl.getAttribute('data-raw') || codeEl.textContent;
      const ok = await copyText(text);
      if (ok) {
        const original = btn.innerHTML;
        btn.classList.add('copied');
        btn.innerHTML = '✓ Скопировано';
        showToast('Команды скопированы');
        setTimeout(() => {
          btn.classList.remove('copied');
          btn.innerHTML = original;
        }, 1600);
      }
    });
  });

  // 5. Presets & Interactive Builder State
  const PRESETS = {
    web: {
      target: 'Веб-сервер (ALT Linux)',
      iface: 'eth0',
      subnet: '192.168.10.0/24',
      pingHost: '192.168.10.5',
      sshPort: '22',
      serverIp: '192.168.10.10',
      services: [
        { id: 1, name: 'HTTP', proto: 'tcp', port: '80', scope: 'any', customSrc: '' },
        { id: 2, name: 'HTTPS', proto: 'tcp', port: '443', scope: 'any', customSrc: '' }
      ]
    },
    ldap: {
      target: 'Сервер каталогов LDAP (ALT Linux)',
      iface: 'ens33',
      subnet: '192.168.55.0/24',
      pingHost: '192.168.55.20',
      sshPort: '22',
      serverIp: '192.168.55.10',
      services: [
        { id: 1, name: 'LDAP', proto: 'tcp', port: '389', scope: 'admin', customSrc: '' },
        { id: 2, name: 'LDAPS', proto: 'tcp', port: '636', scope: 'admin', customSrc: '' }
      ]
    },
    db: {
      target: 'Сервер БД PostgreSQL (ALT Linux)',
      iface: 'ens33',
      subnet: '192.168.20.0/24',
      pingHost: '192.168.20.10',
      sshPort: '22',
      serverIp: '192.168.20.50',
      services: [
        { id: 1, name: 'PostgreSQL', proto: 'tcp', port: '5432', scope: 'admin', customSrc: '' }
      ]
    },
    dns: {
      target: 'DNS-сервер BIND (ALT Linux)',
      iface: 'eth0',
      subnet: '10.10.10.0/24',
      pingHost: '10.10.10.5',
      sshPort: '22',
      serverIp: '10.10.10.53',
      services: [
        { id: 1, name: 'DNS (UDP)', proto: 'udp', port: '53', scope: 'any', customSrc: '' },
        { id: 2, name: 'DNS (TCP)', proto: 'tcp', port: '53', scope: 'any', customSrc: '' }
      ]
    },
    smb: {
      target: 'Файловый сервер Samba (ALT Linux)',
      iface: 'enp0s3',
      subnet: '192.168.30.0/24',
      pingHost: '192.168.30.2',
      sshPort: '22',
      serverIp: '192.168.30.15',
      services: [
        { id: 1, name: 'SMB', proto: 'tcp', port: '445', scope: 'admin', customSrc: '' },
        { id: 2, name: 'NetBIOS', proto: 'tcp', port: '139', scope: 'admin', customSrc: '' }
      ]
    }
  };

  let nextServiceId = 10;
  let state = {
    presetKey: 'web',
    target: PRESETS.web.target,
    iface: PRESETS.web.iface,
    subnet: PRESETS.web.subnet,
    pingHost: PRESETS.web.pingHost,
    sshPort: PRESETS.web.sshPort,
    serverIp: PRESETS.web.serverIp,
    useIface: true,
    dropInvalid: false,
    useCounter: true,
    family: 'inet',
    services: PRESETS.web.services.map((s) => ({ ...s }))
  };

  const elTarget = document.getElementById('cfg-target');
  const elIface = document.getElementById('cfg-iface');
  const elSubnet = document.getElementById('cfg-subnet');
  const elPing = document.getElementById('cfg-ping');
  const elSshPort = document.getElementById('cfg-ssh-port');
  const elServerIp = document.getElementById('cfg-server-ip');
  const elUseIface = document.getElementById('opt-use-iface');
  const elDropInvalid = document.getElementById('opt-drop-invalid');
  const elUseCounter = document.getElementById('opt-use-counter');
  const elFamily = document.getElementById('opt-family');
  const serviceListEl = document.getElementById('service-list');
  const addServiceBtn = document.getElementById('add-service-btn');

  function getIfaceExpr() {
    const clean = (state.iface || '').trim();
    return state.useIface && clean ? `iifname "${clean}" ` : '';
  }

  function getCounterExpr() {
    return state.useCounter ? 'counter ' : '';
  }

  function resolveServiceSource(srv) {
    if (srv.scope === 'any') return { expr: '', label: 'Любая (0.0.0.0/0)' };
    if (srv.scope === 'admin') {
      const sub = (state.subnet || '192.168.10.0/24').trim();
      return { expr: `ip saddr ${sub} `, label: sub };
    }
    const cust = (srv.customSrc || '').trim() || '10.0.0.0/24';
    return { expr: `ip saddr ${cust} `, label: cust };
  }

  function renderServiceRows() {
    if (!serviceListEl) return;
    if (state.services.length === 0) {
      serviceListEl.innerHTML = '<div class="service-row-empty">Дополнительных сервисов нет. Нажмите «+ Добавить».</div>';
      return;
    }

    serviceListEl.innerHTML = state.services.map((srv) => `
      <div class="service-row ${srv.scope === 'custom' ? 'has-custom' : ''}" data-id="${srv.id}">
        <input type="text" class="form-input font-sans srv-name" value="${escapeHtml(srv.name)}" placeholder="Сервис" aria-label="Название сервиса">
        <select class="form-select srv-proto" aria-label="Протокол">
          <option value="tcp" ${srv.proto === 'tcp' ? 'selected' : ''}>TCP</option>
          <option value="udp" ${srv.proto === 'udp' ? 'selected' : ''}>UDP</option>
        </select>
        <input type="text" class="form-input srv-port" value="${escapeHtml(srv.port)}" placeholder="80" aria-label="Порт">
        <select class="form-select srv-scope" aria-label="Источник">
          <option value="any" ${srv.scope === 'any' ? 'selected' : ''}>Любые сети</option>
          <option value="admin" ${srv.scope === 'admin' ? 'selected' : ''}>Сеть админ.</option>
          <option value="custom" ${srv.scope === 'custom' ? 'selected' : ''}>Своя сеть/IP</option>
        </select>
        <input type="text" class="form-input custom-src-input srv-custom" value="${escapeHtml(srv.customSrc)}" placeholder="10.0.0.0/24" aria-label="Свой IP или подсеть">
        <button type="button" class="btn btn-danger-ghost srv-del" title="Удалить" aria-label="Удалить">✕</button>
      </div>
    `).join('');

    serviceListEl.querySelectorAll('.service-row').forEach((row) => {
      const id = Number(row.getAttribute('data-id'));
      const srv = state.services.find((s) => s.id === id);
      if (!srv) return;

      row.querySelector('.srv-name').addEventListener('input', (e) => {
        srv.name = e.target.value;
        updateAllOutputs();
      });
      row.querySelector('.srv-proto').addEventListener('change', (e) => {
        srv.proto = e.target.value;
        updateAllOutputs();
      });
      row.querySelector('.srv-port').addEventListener('input', (e) => {
        srv.port = e.target.value;
        updateAllOutputs();
      });
      row.querySelector('.srv-scope').addEventListener('change', (e) => {
        srv.scope = e.target.value;
        row.classList.toggle('has-custom', srv.scope === 'custom');
        updateAllOutputs();
      });
      row.querySelector('.srv-custom').addEventListener('input', (e) => {
        srv.customSrc = e.target.value;
        updateAllOutputs();
      });
      row.querySelector('.srv-del').addEventListener('click', () => {
        state.services = state.services.filter((s) => s.id !== id);
        renderServiceRows();
        updateAllOutputs();
      });
    });
  }

  function buildRulesModel() {
    const ifaceClean = (state.iface || 'eth0').trim();
    const ifaceCol = state.useIface ? ifaceClean : 'Любой';
    const subnetClean = (state.subnet || '192.168.10.0/24').trim();
    const pingClean = (state.pingHost || '192.168.10.5').trim();
    const sshClean = (state.sshPort || '22').trim();

    const rows = [
      {
        num: '1',
        chain: 'input',
        proto: 'all',
        port: '—',
        source: '0.0.0.0/0',
        iface: 'lo',
        action: 'accept',
        note: 'Локальный интерфейс loopback'
      },
      {
        num: '2',
        chain: 'input',
        proto: 'all',
        port: 'established,related',
        source: '0.0.0.0/0',
        iface: 'Любой',
        action: 'accept',
        note: 'Установленные и связанные соединения'
      }
    ];

    let idx = 3;
    if (state.dropInvalid) {
      rows.push({
        num: String(idx++),
        chain: 'input',
        proto: 'all',
        port: 'invalid',
        source: '0.0.0.0/0',
        iface: 'Любой',
        action: 'drop',
        note: 'Отбрасывание некорректных пакетов'
      });
    }

    rows.push({
      num: String(idx++),
      chain: 'input',
      proto: 'TCP',
      port: sshClean,
      source: subnetClean,
      iface: ifaceCol,
      action: 'accept',
      note: 'Удалённое администрирование SSH'
    });

    state.services.forEach((srv) => {
      const srcInfo = resolveServiceSource(srv);
      const portClean = (srv.port || '80').trim();
      const nameClean = (srv.name || 'Сервис').trim();
      rows.push({
        num: String(idx++),
        chain: 'input',
        proto: srv.proto.toUpperCase(),
        port: portClean,
        source: srcInfo.label,
        iface: ifaceCol,
        action: 'accept',
        note: `Доступ к сервису ${nameClean}`
      });
    });

    if (pingClean) {
      rows.push({
        num: String(idx++),
        chain: 'input',
        proto: 'ICMP',
        port: 'echo-request (8)',
        source: pingClean,
        iface: ifaceCol,
        action: 'accept',
        note: 'Разрешён ping с выделенного хоста'
      });
    }

    rows.push(
      {
        num: 'Policy',
        chain: 'input',
        proto: 'all',
        port: '—',
        source: '0.0.0.0/0',
        iface: 'Любой',
        action: 'drop',
        note: 'Политика по умолчанию: запрещено всё остальное'
      },
      {
        num: 'Policy',
        chain: 'forward',
        proto: 'all',
        port: '—',
        source: '0.0.0.0/0',
        iface: 'Любой',
        action: 'drop',
        note: 'Запрет транзитного трафика'
      },
      {
        num: 'Policy',
        chain: 'output',
        proto: 'all',
        port: '—',
        source: '0.0.0.0/0',
        iface: 'Любой',
        action: 'accept',
        note: 'Разрешён исходящий трафик сервера'
      }
    );

    return rows;
  }

  let latestRulesRows = [];

  function updateAllOutputs() {
    const target = (state.target || 'Сервер (ALT Linux)').trim();
    const iface = (state.iface || 'eth0').trim();
    const subnet = (state.subnet || '192.168.10.0/24').trim();
    const pingHost = (state.pingHost || '192.168.10.5').trim();
    const sshPort = (state.sshPort || '22').trim();
    const serverIp = (state.serverIp || '192.168.10.10').trim();
    const fam = state.family || 'inet';
    const iExpr = getIfaceExpr();
    const cExpr = getCounterExpr();

    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };
    setText('hero-target', target);
    setText('hero-iface', iface);
    setText('hero-subnet', subnet);
    setText('hero-ping', pingHost || 'Отключён');

    setText('svg-table-text', `${fam} filter`);
    setText('svg-iface-label', `iifname: ${iface}`);
    setText('svg-ssh-label', `SSH tcp/${sshPort} ← ${subnet}`);
    const srvSummary = state.services.length
      ? state.services.map((s) => `${s.name || 'Srv'} ${s.port}`).slice(0, 3).join(', ')
      : 'Доп. сервисы не заданы';
    setText('svg-srv-label', srvSummary);
    setText('svg-icmp-label', pingHost ? `ICMP ping ← ${pingHost}` : 'ICMP ping: запрещён');
    setText('svg-policy-bar', `table ${fam} filter:   input = drop   ·   forward = drop   ·   output = accept`);

    // Step 1.1
    const step1Prep = [
      '# 1. Проверка сетевых интерфейсов и IP-адресов',
      'ip -br a',
      `ip a show ${iface}`,
      'ip -br r',
      '',
      '# 2. Проверка наличия пакета nftables в ALT Linux',
      'rpm -q nftables',
      'nft --version',
      '',
      '# Если пакет не установлен:',
      'apt-get update && apt-get install -y nftables'
    ].join('\n');
    renderCode('code-step1-prep', step1Prep);

    // Step 1.2
    const step1BaseLines = [
      '# Полная очистка действующих правил',
      'nft flush ruleset',
      '',
      `# Создание таблицы ${fam} filter и цепочек с политиками по умолчанию`,
      `nft add table ${fam} filter`,
      `nft 'add chain ${fam} filter input { type filter hook input priority filter; policy drop; }'`,
      `nft 'add chain ${fam} filter forward { type filter hook forward priority filter; policy drop; }'`,
      `nft 'add chain ${fam} filter output { type filter hook output priority filter; policy accept; }'`,
      '',
      '# Локальный интерфейс и установленные соединения',
      `nft add rule ${fam} filter input iifname "lo" ${cExpr}accept`,
      `nft add rule ${fam} filter input ct state established,related ${cExpr}accept`
    ];
    if (state.dropInvalid) {
      step1BaseLines.push('', '# Отбрасывание некорректных (invalid) пакетов', `nft add rule ${fam} filter input ct state invalid ${cExpr}drop`);
    }
    renderCode('code-step1-base', step1BaseLines.join('\n'));

    // Step 2
    setText('code-step2-title', `ALT Linux · Правила nft для «${target}»`);
    const step2Lines = [
      `# 1. SSH (tcp/${sshPort}) только из ${subnet}`,
      `nft add rule ${fam} filter input ${iExpr}ip saddr ${subnet} tcp dport ${sshPort} ${cExpr}accept`
    ];

    state.services.forEach((srv, i) => {
      const srcInfo = resolveServiceSource(srv);
      const portClean = (srv.port || '80').trim();
      const nameClean = (srv.name || 'Сервис').trim();
      const scopeDesc = srv.scope === 'any' ? 'из любых сетей' : `только из ${srcInfo.label}`;
      step2Lines.push(
        '',
        `# ${i + 2}. ${nameClean} (${srv.proto}/${portClean}) ${scopeDesc}`,
        `nft add rule ${fam} filter input ${iExpr}${srcInfo.expr}${srv.proto} dport ${portClean} ${cExpr}accept`
      );
    });

    if (pingHost) {
      step2Lines.push(
        '',
        `# ${state.services.length + 2}. ICMP echo-request (ping) только с ${pingHost}`,
        `nft add rule ${fam} filter input ${iExpr}ip saddr ${pingHost} icmp type echo-request ${cExpr}accept`
      );
    }
    renderCode('code-step2-rules', step2Lines.join('\n'));

    // Step 3.1
    const step3List = [
      '# Просмотр всех правил с номерами handle и счётчиками',
      'nft -a list ruleset',
      '',
      '# Просмотр только цепочки input',
      `nft -a list chain ${fam} filter input`
    ].join('\n');
    renderCode('code-step3-list', step3List);

    // Step 3.2
    const testLines = [
      `# --- С РАЗРЕШЁННОГО хоста (${pingHost || subnet}) ---`,
      `ping -c 3 ${serverIp}                      # должен проходить`,
      `nc -zv ${serverIp} ${sshPort}                     # SSH: succeeded`
    ];
    state.services.forEach((srv) => {
      const portClean = (srv.port || '80').trim();
      const flagUdp = srv.proto === 'udp' ? '-u ' : '';
      testLines.push(`nc -zv ${flagUdp}${serverIp} ${portClean}                    # ${srv.name || 'Сервис'}: open`);
    });
    testLines.push(
      '',
      '# --- С НЕРАЗРЕШЁННОГО хоста ---',
      `ping -c 3 ${serverIp}                      # 100% packet loss (drop)`,
      `nc -zv -w 3 ${serverIp} ${sshPort}                # timed out (drop)`
    );
    const restrictedSrv = state.services.find((s) => s.scope !== 'any');
    if (restrictedSrv) {
      testLines.push(`nc -zv -w 3 ${serverIp} ${restrictedSrv.port}               # ${restrictedSrv.name}: timed out (drop)`);
    }
    renderCode('code-step3-tests', testLines.join('\n'));

    // Step 3.3
    const step3Save = [
      '# Сохранить активный набор правил в /etc/nftables/nftables.nft',
      'mkdir -p /etc/nftables',
      "printf '#!/usr/sbin/nft -f\\n\\nflush ruleset\\n\\n' > /etc/nftables/nftables.nft",
      'nft list ruleset >> /etc/nftables/nftables.nft',
      'chmod 644 /etc/nftables/nftables.nft',
      '',
      '# Проверка синтаксиса, включение автозапуска и статус службы',
      'nft -c -f /etc/nftables/nftables.nft',
      'systemctl enable --now nftables',
      'systemctl status nftables --no-pager'
    ].join('\n');
    renderCode('code-step3-save', step3Save);

    // Full Declarative Config
    setText('full-config-title', `ALT Linux · /etc/nftables/nftables.nft (${target})`);
    const cfgLines = [
      'mkdir -p /etc/nftables',
      "cat > /etc/nftables/nftables.nft <<'EOF'",
      '#!/usr/sbin/nft -f',
      '',
      'flush ruleset',
      '',
      `table ${fam} filter {`,
      '    chain input {',
      '        type filter hook input priority filter; policy drop;',
      '',
      `        iifname "lo" ${cExpr}accept`,
      `        ct state established,related ${cExpr}accept`
    ];
    if (state.dropInvalid) {
      cfgLines.push(`        ct state invalid ${cExpr}drop`);
    }
    cfgLines.push(
      '',
      `        # SSH (tcp/${sshPort}) только из ${subnet}`,
      `        ${iExpr}ip saddr ${subnet} tcp dport ${sshPort} ${cExpr}accept`
    );
    state.services.forEach((srv) => {
      const srcInfo = resolveServiceSource(srv);
      const portClean = (srv.port || '80').trim();
      const nameClean = (srv.name || 'Сервис').trim();
      const scopeDesc = srv.scope === 'any' ? 'из любых сетей' : `только из ${srcInfo.label}`;
      cfgLines.push(
        '',
        `        # ${nameClean} (${srv.proto}/${portClean}) ${scopeDesc}`,
        `        ${iExpr}${srcInfo.expr}${srv.proto} dport ${portClean} ${cExpr}accept`
      );
    });
    if (pingHost) {
      cfgLines.push(
        '',
        `        # ICMP echo-request (ping) только с ${pingHost}`,
        `        ${iExpr}ip saddr ${pingHost} icmp type echo-request ${cExpr}accept`
      );
    }
    cfgLines.push(
      '    }',
      '',
      '    chain forward {',
      '        type filter hook forward priority filter; policy drop;',
      '    }',
      '',
      '    chain output {',
      '        type filter hook output priority filter; policy accept;',
      '    }',
      '}',
      'EOF',
      'chmod 644 /etc/nftables/nftables.nft',
      '',
      '# Проверка синтаксиса, атомарное применение и автозапуск',
      'nft -c -f /etc/nftables/nftables.nft && nft -f /etc/nftables/nftables.nft',
      'systemctl enable --now nftables',
      'nft -a list ruleset'
    );
    renderCode('code-full-config', cfgLines.join('\n'));

    // Render Rules Table
    latestRulesRows = buildRulesModel();
    const tbody = document.getElementById('rules-table-body');
    const countEl = document.getElementById('rules-count');
    if (countEl) countEl.textContent = String(latestRulesRows.length);

    if (tbody) {
      tbody.innerHTML = latestRulesRows.map((r) => {
        const badgeCls = r.action === 'accept' ? 'badge-accept' : 'badge-drop';
        return `
          <tr>
            <td><code>${escapeHtml(r.num)}</code></td>
            <td><span class="badge badge-chain">${escapeHtml(r.chain)}</span></td>
            <td><code>${escapeHtml(r.proto)}</code></td>
            <td><code>${escapeHtml(r.port)}</code></td>
            <td><code>${escapeHtml(r.source)}</code></td>
            <td><code>${escapeHtml(r.iface)}</code></td>
            <td><span class="badge ${badgeCls}">${escapeHtml(r.action)}</span></td>
            <td>${escapeHtml(r.note)}</td>
          </tr>
        `;
      }).join('');
    }
  }

  function loadPreset(key, scrollToBuilder) {
    const p = PRESETS[key];
    if (!p) return;
    state.presetKey = key;
    state.target = p.target;
    state.iface = p.iface;
    state.subnet = p.subnet;
    state.pingHost = p.pingHost;
    state.sshPort = p.sshPort;
    state.serverIp = p.serverIp;
    state.services = p.services.map((s) => ({ ...s, id: nextServiceId++ }));

    if (elTarget) elTarget.value = state.target;
    if (elIface) elIface.value = state.iface;
    if (elSubnet) elSubnet.value = state.subnet;
    if (elPing) elPing.value = state.pingHost;
    if (elSshPort) elSshPort.value = state.sshPort;
    if (elServerIp) elServerIp.value = state.serverIp;

    document.querySelectorAll('.preset-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-preset') === key);
    });

    renderServiceRows();
    updateAllOutputs();

    if (scrollToBuilder) {
      const builderEl = document.getElementById('builder');
      if (builderEl) builderEl.scrollIntoView({ behavior: 'smooth' });
      showToast(`Загружен вариант: ${p.target}`);
    }
  }

  document.querySelectorAll('.preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => loadPreset(btn.getAttribute('data-preset'), false));
  });
  document.querySelectorAll('.load-preset-trigger').forEach((btn) => {
    btn.addEventListener('click', () => loadPreset(btn.getAttribute('data-preset'), true));
  });

  function bindInput(el, field) {
    if (!el) return;
    el.addEventListener('input', (e) => {
      state[field] = e.target.value;
      updateAllOutputs();
    });
  }
  bindInput(elTarget, 'target');
  bindInput(elIface, 'iface');
  bindInput(elSubnet, 'subnet');
  bindInput(elPing, 'pingHost');
  bindInput(elSshPort, 'sshPort');
  bindInput(elServerIp, 'serverIp');

  if (elUseIface) {
    elUseIface.addEventListener('change', (e) => {
      state.useIface = e.target.checked;
      updateAllOutputs();
    });
  }
  if (elDropInvalid) {
    elDropInvalid.addEventListener('change', (e) => {
      state.dropInvalid = e.target.checked;
      updateAllOutputs();
    });
  }
  if (elUseCounter) {
    elUseCounter.addEventListener('change', (e) => {
      state.useCounter = e.target.checked;
      updateAllOutputs();
    });
  }
  if (elFamily) {
    elFamily.addEventListener('change', (e) => {
      state.family = e.target.value;
      updateAllOutputs();
    });
  }
  if (addServiceBtn) {
    addServiceBtn.addEventListener('click', () => {
      state.services.push({
        id: nextServiceId++,
        name: 'Новый сервис',
        proto: 'tcp',
        port: '8080',
        scope: 'admin',
        customSrc: ''
      });
      renderServiceRows();
      updateAllOutputs();
    });
  }

  // Table Copy Buttons
  const copyMdBtn = document.getElementById('copy-md-table');
  const copyTsvBtn = document.getElementById('copy-tsv-table');

  if (copyMdBtn) {
    copyMdBtn.addEventListener('click', async () => {
      const header = '| № | Цепочка | Протокол | Порт / Тип | Источник | Интерфейс | Действие | Комментарий |';
      const sep = '|---|---|---|---|---|---|---|---|';
      const lines = latestRulesRows.map((r) =>
        `| ${r.num} | ${r.chain} | ${r.proto} | ${r.port} | ${r.source} | ${r.iface} | ${r.action} | ${r.note} |`
      );
      const ok = await copyText([header, sep, ...lines].join('\n'));
      if (ok) showToast('Таблица скопирована (Markdown)');
    });
  }

  if (copyTsvBtn) {
    copyTsvBtn.addEventListener('click', async () => {
      const header = ['№', 'Цепочка', 'Протокол', 'Порт / Тип', 'Источник', 'Интерфейс', 'Действие', 'Комментарий'].join('\t');
      const lines = latestRulesRows.map((r) =>
        [r.num, r.chain, r.proto, r.port, r.source, r.iface, r.action, r.note].join('\t')
      );
      const ok = await copyText([header, ...lines].join('\n'));
      if (ok) showToast('Таблица скопирована для Word / Excel');
    });
  }

  // 6. Live Search / Filter
  const searchInput = document.getElementById('doc-search');
  const searchClear = document.getElementById('search-clear');
  const searchStatus = document.getElementById('search-status');
  const searchStatusText = document.getElementById('search-status-text');
  const searchResetBtn = document.getElementById('search-reset-btn');
  const sections = Array.from(document.querySelectorAll('.doc-section'));
  const navLinks = Array.from(document.querySelectorAll('.nav-link'));

  function runSearch(query) {
    const q = query.trim().toLowerCase();
    if (searchClear) searchClear.classList.toggle('visible', q.length > 0);

    if (!q) {
      sections.forEach((s) => s.classList.remove('searchable-hidden'));
      navLinks.forEach((l) => l.parentElement.classList.remove('searchable-hidden'));
      if (searchStatus) searchStatus.classList.remove('visible');
      return;
    }

    let matched = 0;
    const matchedIds = new Set();

    sections.forEach((sec) => {
      const hit = sec.textContent.toLowerCase().includes(q);
      sec.classList.toggle('searchable-hidden', !hit);
      if (hit) {
        matched++;
        matchedIds.add(sec.id);
      }
    });

    navLinks.forEach((link) => {
      const targetId = (link.getAttribute('href') || '').replace('#', '');
      const show = matchedIds.has(targetId) || link.textContent.toLowerCase().includes(q);
      link.parentElement.classList.toggle('searchable-hidden', !show);
    });

    if (searchStatus && searchStatusText) {
      searchStatus.classList.add('visible');
      searchStatusText.textContent = matched > 0
        ? `Найдено разделов по запросу «${query}»: ${matched}`
        : `По запросу «${query}» ничего не найдено.`;
    }
  }

  if (searchInput) searchInput.addEventListener('input', (e) => runSearch(e.target.value));
  if (searchClear) {
    searchClear.addEventListener('click', () => {
      searchInput.value = '';
      runSearch('');
      searchInput.focus();
    });
  }
  if (searchResetBtn) {
    searchResetBtn.addEventListener('click', () => {
      searchInput.value = '';
      runSearch('');
    });
  }

  // 7. Interactive Exam Quiz (nftables)
  const QUIZ_DATA = [
    {
      q: '1. Какой командой проверить синтаксис /etc/nftables/nftables.nft без применения правил?',
      options: [
        'nft -c -f /etc/nftables/nftables.nft',
        'nft --test /etc/nftables/nftables.nft',
        'nft check ruleset',
        'nft -a list ruleset'
      ],
      correct: 0,
      explain: 'Флаг -c (--check) в сочетании с -f проверяет синтаксис файла без загрузки правил в ядро.'
    },
    {
      q: '2. Как задать политику по умолчанию «запретить всё» для цепочки input в nftables?',
      options: [
        'nft policy input drop',
        'type filter hook input priority filter; policy drop;',
        'nft -P input drop',
        'chain input default drop'
      ],
      correct: 1,
      explain: 'Политика по умолчанию задаётся в определении базовой цепочки параметром policy drop;.'
    },
    {
      q: '3. Как разрешить ICMP ping (echo-request) только с хоста 192.168.55.20 на интерфейсе ens33?',
      options: [
        'nft add rule inet filter input iifname "ens33" ip daddr 192.168.55.20 icmp type echo-request accept',
        'nft add rule inet filter input iifname "ens33" ip saddr 192.168.55.20 icmp type echo-request accept',
        'nft add rule inet filter output oifname "ens33" ip saddr 192.168.55.20 icmp accept',
        'nft add rule inet filter input iifname "ens33" tcp dport icmp accept'
      ],
      correct: 1,
      explain: 'Входящий интерфейс задаётся через iifname, адрес источника — ip saddr, тип запроса — icmp type echo-request.'
    },
    {
      q: '4. Как вывести активные правила вместе с номерами handle для последующего удаления?',
      options: [
        'nft --line-numbers list',
        'nft -a list ruleset',
        'nft -v show all',
        'systemctl status nftables'
      ],
      correct: 1,
      explain: 'Флаг -a (--handle) выводит дескриптор handle рядом с каждым правилом.'
    },
    {
      q: '5. Вы ошиблись в правиле с handle 7 в цепочке input. Как удалить именно его?',
      options: [
        'nft flush rule inet filter input 7',
        'nft remove inet filter input 7',
        'nft delete rule inet filter input handle 7',
        'nft -D input 7'
      ],
      correct: 2,
      explain: 'В nftables отдельное правило удаляется командой nft delete rule <семейство> <таблица> <цепочка> handle <номер>.'
    }
  ];

  const quizContainer = document.getElementById('quiz-container');
  const quizScoreEl = document.getElementById('quiz-score');
  const quizResetBtn = document.getElementById('quiz-reset-btn');
  let quizAnswers = {};

  function renderQuiz() {
    if (!quizContainer) return;
    quizContainer.innerHTML = QUIZ_DATA.map((item, idx) => `
      <div class="quiz-item" data-q="${idx}">
        <div class="quiz-q">${escapeHtml(item.q)}</div>
        <div class="quiz-options">
          ${item.options.map((opt, oIdx) => `
            <button type="button" class="quiz-opt" data-q="${idx}" data-o="${oIdx}">${escapeHtml(opt)}</button>
          `).join('')}
        </div>
        <div class="quiz-feedback" id="quiz-fb-${idx}"></div>
      </div>
    `).join('');

    quizContainer.querySelectorAll('.quiz-opt').forEach((btn) => {
      btn.addEventListener('click', () => {
        const qIdx = Number(btn.getAttribute('data-q'));
        const oIdx = Number(btn.getAttribute('data-o'));
        if (quizAnswers[qIdx] !== undefined) return;
        const item = QUIZ_DATA[qIdx];
        const isCorrect = oIdx === item.correct;
        quizAnswers[qIdx] = isCorrect;

        const parent = btn.closest('.quiz-item');
        parent.querySelectorAll('.quiz-opt').forEach((b) => {
          b.disabled = true;
          const bi = Number(b.getAttribute('data-o'));
          if (bi === item.correct) b.classList.add('correct');
          else if (bi === oIdx && !isCorrect) b.classList.add('wrong');
        });

        const fb = document.getElementById(`quiz-fb-${qIdx}`);
        if (fb) {
          fb.classList.add('visible');
          fb.textContent = (isCorrect ? '✓ Верно. ' : '✕ Неверно. ') + item.explain;
        }
        updateQuizScore();
      });
    });
    updateQuizScore();
  }

  function updateQuizScore() {
    if (!quizScoreEl) return;
    const score = Object.values(quizAnswers).filter(Boolean).length;
    quizScoreEl.textContent = `${score} / ${QUIZ_DATA.length}`;
  }

  if (quizResetBtn) {
    quizResetBtn.addEventListener('click', () => {
      quizAnswers = {};
      renderQuiz();
    });
  }

  // 8. Persistent Exam Checklist
  const checklistEl = document.getElementById('exam-checklist');
  const progressFill = document.getElementById('checklist-progress');
  const progressLabel = document.getElementById('checklist-label');
  const checklistResetBtn = document.getElementById('checklist-reset-btn');

  function updateChecklistUI() {
    if (!checklistEl) return;
    const boxes = Array.from(checklistEl.querySelectorAll('input[type="checkbox"]'));
    let done = 0;
    const saved = {};
    boxes.forEach((cb) => {
      saved[cb.id] = cb.checked;
      cb.closest('li').classList.toggle('done', cb.checked);
      if (cb.checked) done++;
    });
    const pct = boxes.length ? Math.round((done / boxes.length) * 100) : 0;
    if (progressFill) progressFill.style.width = pct + '%';
    if (progressLabel) progressLabel.textContent = `${done} / ${boxes.length}`;
    lsSet('nftables-exam-checklist', JSON.stringify(saved));
  }

  if (checklistEl) {
    try {
      const saved = JSON.parse(lsGet('nftables-exam-checklist', '{}'));
      checklistEl.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
        if (saved[cb.id]) cb.checked = true;
        cb.addEventListener('change', updateChecklistUI);
      });
    } catch (e) {
      checklistEl.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
        cb.addEventListener('change', updateChecklistUI);
      });
    }
    updateChecklistUI();
  }

  if (checklistResetBtn && checklistEl) {
    checklistResetBtn.addEventListener('click', () => {
      checklistEl.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
        cb.checked = false;
      });
      updateChecklistUI();
    });
  }

  // 9. Active Nav Link on Scroll
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = entry.target.id;
            navLinks.forEach((link) => {
              link.classList.toggle('active', link.getAttribute('href') === '#' + id);
            });
          }
        });
      },
      { rootMargin: '-20% 0px -70% 0px', threshold: 0 }
    );
    sections.forEach((sec) => observer.observe(sec));
  }

  // Initial render
  loadPreset('web', false);
  renderQuiz();
})();
