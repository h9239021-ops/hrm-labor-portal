/* HRM 노무관리파트 업무포털 */
(function(){
  "use strict";
  var C = window.SUPABASE_CONFIG || {};
  var sb = window.supabase.createClient(C.url, C.anonKey, { auth: { storageKey: "hrm-portal-auth", persistSession: true, autoRefreshToken: true } });
  var DASHBOARD_URL = "https://h9239021-ops.github.io/labor-compliance-ledger/";
  var app = document.getElementById("app");
  var me = null;               // { email, name, team, perms }
  var S = { staff: [], org: [], events: [], faq: [], pages: [], recs: {}, loaded: false };
  var LV = { none: 0, read: 1, write: 2, edit: 3, manage: 4 };
  var LV_LABEL = { none: "없음", read: "읽기", write: "쓰기", edit: "편집", manage: "관리" };
  var UNITS = [["MS","MS"],["HQ","HQ"],["CCE","CC CTO(E)"],["CCD","CC CTO(D)"],["DW","DW"],["EN","EN"],["ST","ST"],["PA","PA"],["CF","CF"],["MT","MT"]];
  var SPECIAL_SUB = "사업부별 담당";
  var CATS = [
    { id: "att", name: "근태", ic: "🕒", desc: "선택적 근로시간제 운영, 분기 근태 미준수 관리, 시간외근로·보상휴가",
      items: ["근태 운영", "(분기)근태 미준수 관리", "시간외근로"],
      menus: [["manual", "근태관리 매뉴얼"], ["violations", "근태 위반자 관리"], ["worktypes", "근무형태 현황"]] },
    { id: "leave", name: "휴가", ic: "🌴", desc: "연차·연차 촉진, 리프레쉬·보상·경조휴가, 휴가 사용 현황",
      items: ["연차/휴가", "연차 촉진", "휴가 현황"], menus: [["manual", "휴가 매뉴얼"], ["status", "휴가 현황"], ["annual", "연차유급휴가 관리"]] },
    { id: "absence", name: "휴직", ic: "🍼", desc: "모성보호, 육아·질병 휴직, 복직 관리, 휴직·복직 현황",
      items: ["모성보호", "휴직/복직", "휴직 현황"], menus: [["manual", "휴직 매뉴얼"], ["status", "휴직·복직 현황"]] },
    { id: "welfare", name: "복리후생", ic: "🎁", desc: "경조사, 건강검진, 생일·출산·명절 선물, 복지몰",
      items: ["경조사", "건강검진", "선물·상품권", "복지몰"], menus: [["manual", "복리후생 매뉴얼"]] },
    { id: "case", name: "사건", ic: "⚖️", desc: "직장 내 괴롭힘·성희롱·비위행위 조사와 조치, 인사위원회, 징계 이력",
      items: ["괴롭힘/성희롱", "비위행위", "인사위원회", "징계 이력"], menus: [["manual", "사건 처리 매뉴얼"], ["cases", "사건 현황"], ["discipline", "징계 이력"]] },
    { id: "council", name: "노사협의회", ic: "🤝", desc: "분기 노사협의회 운영과 안건 정리",
      items: ["협의회 운영", "안건 정리"], menus: [["manual", "운영 매뉴얼"], ["agenda", "안건 정리"]] },
    { id: "safety", name: "산업안전보건", ic: "⛑️", desc: "산업안전보건위원회, 안전보건교육, 위험성평가, 중대재해 대응",
      items: ["안전보건위원회", "안전보건교육", "위험성평가"], menus: [["manual", "안전보건 관리 매뉴얼"], ["status", "관리 현황"]] },
    { id: "advice", name: "노무자문", ic: "📑", desc: "노무 자문 요청과 검토 의견, 외부 노무법인 자문 이력",
      items: ["자문 요청", "검토 의견", "자문 이력"], menus: [["manual", "자문 절차"], ["opinions", "검토 의견"]] },
    { id: "disabled", name: "장애인근로자 관리", ic: "♿", desc: "장애인 근로자(장애인스포츠단) 채용·근태·급여 관리, 고용부담금",
      items: ["장애인스포츠단", "고용부담금"], menus: [["manual", "관리 매뉴얼"]] },
    { id: "insp", name: "근로감독", ic: "🛡️", desc: "근로감독 대시보드: 대응 매뉴얼, 리스크 관리대장, 감독 대응(자료 취합)",
      items: ["대응 매뉴얼", "리스크 관리대장", "감독 대응"], menus: [["main", "근로감독 대시보드"]], link: DASHBOARD_URL },
    { id: "rules", name: "규정 · 매뉴얼", ic: "📚", desc: "취업규칙·사내 규정 원문과 버전 관리, 취업규칙 개정 절차",
      items: ["규정 목록", "개정 이력", "개정 절차"], menus: [["docs", "규정 목록"], ["manual", "개정 절차 매뉴얼"]] },
    { id: "etc", name: "기타", ic: "📁", desc: "사업부 특이사항, 업무 관련 링크, MIS 결재선 변경, 전적, 온보딩 등",
      items: ["사업부 특이사항", "업무 링크", "MIS 결재선"], menus: [["manual", "기타 매뉴얼"]] }
  ];
  // menus drawn by the shared record list: "cat.menu" → REC_DEF key
  var GEN_MENU = { "leave.status": "leave", "absence.status": "absence", "case.cases": "cases", "case.discipline": "discipline", "council.agenda": "agenda", "safety.status": "safety", "advice.opinions": "opinions" };
  var HOME_KEYS = [["home.org", "업무분장표"], ["home.calendar", "연간 계획 캘린더"], ["home.faq", "FAQ"], ["home.laws", "법령정보"], ["att.automail", "자동 메일"], ["home.staff", "재직자 현황"]];
  var DOW = ["일", "월", "화", "수", "목", "금", "토"];

  /* ---------- utils ---------- */
  function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function $(s, r){ return (r || document).querySelector(s); }
  function $all(s, r){ return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function pad(n){ return (n < 10 ? "0" : "") + n; }
  function ymd(d){ return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function parseD(s){ if (!s) return null; var p = String(s).slice(0, 10).split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function todayStr(){ return ymd(new Date()); }
  function md(s){ var d = parseD(s); return d ? pad(d.getMonth() + 1) + "/" + pad(d.getDate()) + " (" + DOW[d.getDay()] + ")" : ""; }
  function toast(msg){ var t = document.createElement("div"); t.className = "toast"; t.textContent = msg; document.body.appendChild(t); setTimeout(function(){ t.remove(); }, 2200); }
  function level(key){ if (!me) return 0; var p = me.perms || {}; if (LV[p.admin] >= 4) return 4; return LV[p[key]] || 0; }
  function can(key, need){ return level(key) >= LV[need]; }
  function isAdmin(){ return !!me && LV[(me.perms || {}).admin] >= 4; }
  function catVisible(c){ if (isAdmin()) return true; return c.menus.some(function(m){ return level(c.id + "." + m[0]) >= 1; }); }
  function catById(id){ for (var i = 0; i < CATS.length; i++) if (CATS[i].id === id) return CATS[i]; return null; }
  function staffIdx(name){ for (var i = 0; i < S.staff.length; i++) if (S.staff[i].name === name) return i; return -1; }
  function chip(name){
    if (!name) return '<span class="chip empty">-</span>';
    var i = staffIdx(name);
    return '<span class="chip ' + (i >= 0 ? "p" + (i % 6) : "") + '">' + esc(name) + '</span>';
  }
  function logp(area, action, detail){ try { sb.from("portal_log").insert({ email: me.email, area: area, action: action, detail: String(detail || "").slice(0, 4000) }).then(function(){}); } catch(e){} }
  // 상세 변경 이력: 바뀐 칸만 「필드: 이전 → 이후」로 남긴다(본문 HTML은 추가·삭제된 문단 요약)
  var LOG_LBL_X = { target: "이름·대상", emp_id: "사번", join: "입사일", retire: "퇴사일", used: "사용 연차", carry: "이월·기타 미사용", comp: "미사용 보상휴가", first_year_used: "1년 미만 기간 사용", fy_month: "회계연도 시작 월", unpaid: "출근율 제외 기간", absent: "결근 기간", note: "비고",
    group_date: "그룹사 전적일", utype: "사용자 유형", company: "회사", division: "부문", org: "사업부", hq: "본부", office: "실", team: "팀", part: "파트", position: "직책", site: "사업장", email: "회사 메일", email2: "개인 메일", status: "상태", last_day: "마지막 근로일", inactive: "퇴직·제외",
    kind: "구분", role: "역할", scope: "담당 범위", source: "대상", event: "기준일", when: "보내는 시점", offset: "D±n일", day: "매월 발송일", mode: "발송 방식", tagq: "대상 조건", subject: "제목", rcpt_to: "받는 사람", rcpt_cc: "참조", enabled: "켜짐",
    title: "제목", lead: "요약", body_html: "본문", detail_html: "세부 내용", question: "질문", answer: "답변", category: "분류", images: "첨부 이미지", start_date: "시작일", end_date: "종료일", repeat: "반복", repeat_until: "반복 종료", owner_name: "담당자", grp: "그룹", units: "담당 지정" };
  function logLabels(defKey){ var o = Object.assign({}, LOG_LBL_X); var def = defKey && REC_DEF[defKey]; if (def) def.fields.forEach(function(f){ o[f[0]] = f[1]; }); return o; }
  var LOG_SKIP = /^(list|result|mail|body|updated_at|updated_by|created_at|created_by|id|sort|roster_at|roster_status|retire_src|retire_at|inactive_at|case_id)$/;
  function logV(v){ if (v == null || v === "" || v === false) return ""; if (v === true) return "예"; if (typeof v === "object" && !Array.isArray(v)) return v.days ? schedText(v) : JSON.stringify(v); if (Array.isArray(v)) return v.map(function(z){ return z && typeof z === "object" ? (z.start ? z.start + "~" + (z.end || "") : z.name || z.target || JSON.stringify(z)) : z; }).join(", ");
    if (typeof v === "object"){ var ks = Object.keys(v).filter(function(k){ return v[k] !== "" && v[k] != null && v[k] !== false && !(Array.isArray(v[k]) && !v[k].length); }); return ks.map(function(k){ return k + ":" + logV(v[k]); }).join(" "); } return String(v); }
  function htmlParas(h){ if (!h) return []; var t = document.createElement("template"); t.innerHTML = h; var out = [];
    $all("p,li,h1,h2,h3,h4,td,th,summary,blockquote,pre", t.content).forEach(function(el){ if (el.querySelector("p,li,td,table,ul,ol")) return; var s = el.textContent.replace(/\s+/g, " ").trim(); if (s) out.push(s); });
    if (!out.length){ var s0 = t.content.textContent.replace(/\s+/g, " ").trim(); if (s0) out.push(s0); } return out; }
  function paraDiff(a, b){ var ca = {}, cb = {}; a.forEach(function(s){ ca[s] = (ca[s] || 0) + 1; }); b.forEach(function(s){ cb[s] = (cb[s] || 0) + 1; });
    var add = [], del = []; b.forEach(function(s){ if (ca[s] > 0) ca[s]--; else add.push(s); }); a.forEach(function(s){ if (cb[s] > 0) cb[s]--; else del.push(s); });
    function cut(l){ return l.slice(0, 6).map(function(s){ return s.length > 120 ? s.slice(0, 120) + "…" : s; }); } return { add: cut(add), del: cut(del), na: add.length, nd: del.length }; }
  function logChange(area, action, label, before, after, opts){
    opts = opts || {}; before = before || {}; after = after || {}; var L = opts.labels || logLabels(opts.defKey), keys = {}, d = [], p = null;
    (opts.keysFromAfter ? Object.keys(after) : Object.keys(before).concat(Object.keys(after))).forEach(function(k){ keys[k] = 1; });
    Object.keys(keys).forEach(function(k){ if (LOG_SKIP.test(k)) return;
      if (/_html$/.test(k)){ if (before[k] === undefined && action !== "add") { if (after[k] !== undefined) d.push([L[k] || k, "", "(수정)"]); return; } var pd = paraDiff(htmlParas(before[k]), htmlParas(after[k])); if (pd.na || pd.nd){ pd.k = L[k] || k; p = pd; } return; }
      var a = logV(before[k]), b = logV(after[k]); if (a !== b) d.push([L[k] || k, a.slice(0, 200), b.slice(0, 200)]); });
    logp(area, action, JSON.stringify({ t: label || "", d: d.slice(0, 40), p: p }));
  }
  var LOG_ACT = { add: "추가", edit: "수정", "delete": "삭제", perm: "권한 변경", detail: "세부 내용 수정", assign: "담당 지정", "export": "내려받기", "export-all": "전체 내려받기", roster: "인원 현황 업로드", "rule-add": "규칙 추가", "rule-edit": "규칙 수정", "rule-toggle": "규칙 켜기·끄기", order: "순서 변경", sync: "집계 반영", paste: "붙여넣기", password: "비밀번호 변경", month: "월 집계", mail: "메일", "version-add": "개정본 추가", "version-delete": "개정본 삭제", "person-add": "주소록 추가", "person-edit": "주소록 수정", "person-delete": "주소록 삭제" };
  var LOG_AREA_X = { pages: "매뉴얼", org: "업무분장표", faq: "FAQ", calendar: "캘린더", admin: "권한 관리", home: "홈", worktypes: "근무형태" };
  function logAreaName(a){ var hit = null; permKeys().forEach(function(g){ g.keys.forEach(function(k){ if (k[0] === a) hit = g.name === "홈" ? k[1] : g.name + " › " + k[1]; }); }); if (hit) return hit;
    if (LOG_AREA_X[a]) return LOG_AREA_X[a]; var c = (typeof catById === "function") ? catById(String(a).split(".")[0]) : null; return c ? c.name : a; }
  function logParse(l){ var o = { l: l, t: "", d: null, p: null }; var s = l.detail || "";
    if (s.charAt(0) === "{" && s.indexOf('"t"') >= 0){ try { var j = JSON.parse(s); o.t = j.t || ""; o.d = j.d || []; o.p = j.p || null; } catch(e){ o.t = s; } } else o.t = s; return o; }
  function errMsg(r){ return (r && r.error && r.error.message) || "권한이 없거나 저장되지 않았습니다."; }

  /* ---------- modal ---------- */
  function showModal(html, size){
    closeModal();
    var root = document.createElement("div"); root.id = "modalRoot";
    root.innerHTML = '<div class="modal-backdrop"><div class="modal ' + (size || "") + '" role="dialog" aria-modal="true">' + html + '</div></div>';
    document.body.appendChild(root);
    root.firstChild.addEventListener("mousedown", function(e){ if (e.target === root.firstChild && !root.dataset.dirty) closeModal(); });
    return root.querySelector(".modal");
  }
  function closeModal(){ var r = document.getElementById("modalRoot"); if (r) r.remove(); }
  document.addEventListener("keydown", function(e){ if (e.key === "Escape"){ var r = document.getElementById("modalRoot"); if (r && !r.dataset.dirty) closeModal(); } });
  function promptModal(title, hint, value, multiline, onOk){
    var m = showModal('<h3>' + esc(title) + '</h3>' + (hint ? '<p class="hint">' + esc(hint) + '</p>' : '') +
      (multiline ? '<textarea id="pmIn" rows="5">' + esc(value || "") + '</textarea>' : '<input id="pmIn" value="' + esc(value || "") + '">') +
      '<div class="modal-actions"><button class="btn ghost" id="pmNo">취소</button><button class="btn primary" id="pmOk">확인</button></div>', "mid");
    var i = $("#pmIn", m); i.focus();
    $("#pmNo", m).onclick = closeModal;
    $("#pmOk", m).onclick = function(){ var v = i.value; closeModal(); onOk(v); };
  }

  /* ---------- sanitizer + WYSIWYG editor ---------- */
  function cleanHtml(html){
    var t = document.createElement("template"); t.innerHTML = html || "";
    t.content.querySelectorAll("script,style,iframe,object,embed,form,input,textarea,button,select").forEach(function(n){ n.remove(); });
    t.content.querySelectorAll("*").forEach(function(n){
      Array.prototype.slice.call(n.attributes).forEach(function(a){
        var nm = a.name.toLowerCase();
        if (nm.indexOf("on") === 0 || nm === "contenteditable" || (nm === "style" && /expression|url\(/i.test(a.value))) n.removeAttribute(a.name);
        if ((nm === "href" || nm === "src") && /^\s*javascript:/i.test(a.value)) n.removeAttribute(a.name);
      });
      if (n.tagName === "A" && /^https?:/i.test(n.getAttribute("href") || "")){ n.setAttribute("target", "_blank"); n.setAttribute("rel", "noopener"); }
    });
    return t.innerHTML.trim();
  }
  var ED_BTNS = [["lbl","글자"],["bold","<b>B</b>","굵게 (Ctrl+B)"],["italic","<i>I</i>","기울임 (Ctrl+I)"],["under","<u>U</u>","밑줄 (Ctrl+U)"],["strike","<s>S</s>","취소선"],["color",'<span style="color:var(--danger-700);font-weight:700">가</span> 색 ▾',"글자 색"],["hl",'<span style="background:#fff3a3;padding:0 2px">형광</span> ▾',"형광펜"],
    ["sel","fs","글자 크기",[["","글자 크기"],["fs-s","작게"],["normal","보통"],["fs-l","크게"],["fs-xl","아주 크게"]]],["clear","서식 지우기","선택한 글자의 굵게·색·밑줄 등을 모두 지웁니다"],["|"],
    ["h2","제목"],["h3","소제목"],["p","본문"],["|"],["ul","• 목록"],["ol","1. 목록"],["outdent","⇤ 내어쓰기","내어쓰기 (Shift+Tab)"],["indent","⇥ 들여쓰기","들여쓰기 (목록에서는 Tab)"],["|"],
    ["alL","왼쪽","왼쪽 맞춤"],["alC","가운데","가운데 맞춤"],["alR","오른쪽","오른쪽 맞춤"],["alJ","양쪽","양쪽 맞춤"],["sel","lh","줄 간격",[["","줄 간격"],["normal","기본"],["1.3","1.3"],["1.6","1.6"],["2","2.0"]]],["grow"],["undo","↶","되돌리기"],["redo","↷","다시 하기"],["html","HTML로 보기"],["br"],
    ["lbl","넣기"],["link","링크"],["unlink","링크 빼기"],["hr","― 구분선"],["note","안내 박스 ▾"],["acc","▸ 접기 블록"],["table","표 넣기 ▾"],["br"],
    ["lbl","표"],["rowAbove","↑ 행","위에 행 넣기"],["rowAdd","↓ 행","아래에 행 넣기"],["colLeft","← 열","왼쪽에 열 넣기"],["colAdd","→ 열","오른쪽에 열 넣기"],["rowDel","행 삭제"],["colDel","열 삭제"],["|"],
    ["merge","셀 병합","끌어서 선택한 칸들을 하나로 합칩니다"],["split","셀 분할","합친 칸은 원래대로, 한 칸은 좌우 · 위아래로 나눕니다"],["shade","음영 ▾","칸 배경색"],["valign","세로 정렬 ▾","칸 안 위·가운데·아래"],["hdr","머리글 행","첫 행을 머리글로 바꾸거나 되돌립니다"],["colAll","정렬: 칸만"],["sel","tw","표 너비",[["","표 너비"],["60","좁게 60%"],["80","보통 80%"],["100","전체 100%"]]],["tblDel","표 삭제"],
    ["lbl2","칸을 끌거나 Shift+클릭하면 여러 칸 선택 · 열 경계선을 끌면 너비 조절 · Tab으로 다음 칸"]];
  function pickBtns(keys){ return keys.map(function(k){ if (k === "|" || k === "grow") return [k]; return ED_BTNS.filter(function(b){ return b[0] === k || (b[0] === "sel" && b[1] === k); })[0]; }).filter(Boolean); }
  var MAIL_BTNS = pickBtns(["bold", "italic", "under", "color", "hl", "fs", "|", "ul", "ol", "alL", "alC", "|", "link", "note", "table", "rowAdd", "colAdd", "rowDel", "colDel", "|", "clear", "grow", "undo", "redo"]);
  function editorBar(list){ return '<div class="ed-bar' + (list ? " ed-bar-mail" : "") + '" id="edBar">' + (list || ED_BTNS).map(function(b){ if (b[0] === "|") return '<span class="sep"></span>'; if (b[0] === "grow") return '<span class="grow"></span>';
      if (b[0] === "br") return '<span class="brk"></span>'; if (b[0] === "lbl") return '<span class="lbl">' + b[1] + '</span>'; if (b[0] === "lbl2") return '<span class="lbl2">' + b[1] + '</span>';
      if (b[0] === "sel") return '<select data-edsel="' + b[1] + '" title="' + b[2] + '">' + b[3].map(function(o){ return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join("") + '</select>';
      return '<button type="button" data-ed="' + b[0] + '"' + (b[2] ? ' title="' + b[2] + '"' : '') + '>' + b[1] + '</button>'; }).join("") + '</div>'; }
  // host contains #edBar, #edBody (contenteditable) and #edHtml (textarea). returns { getHtml, dirty }
  function wireEditor(host, onDirty){
    var body = $("#edBody", host), box = $("#edHtml", host), htmlMode = false, st = { dirty: false };
    function dirty(){ st.dirty = true; if (onDirty) onDirty(); }
    try { document.execCommand("styleWithCSS", false, false); document.execCommand("defaultParagraphSeparator", false, "p"); } catch(e){}
    body.addEventListener("input", dirty); box.addEventListener("input", dirty);
    // 접기 블록(details)은 편집하는 동안 모두 펼쳐 두고, 저장할 때 원래 접힌 상태로 되돌린다
    function openAcc(root){ $all("details", root).forEach(function(d){ if (!d.open){ d.open = true; d.setAttribute("data-edo", "1"); } var b = d.querySelector(":scope>.acc-b"); if (!b){ b = document.createElement("div"); b.className = "acc-b"; while (d.lastChild && d.lastChild.tagName !== "SUMMARY") b.insertBefore(d.lastChild, b.firstChild); d.appendChild(b); } if (!b.children.length && !b.textContent.trim()) b.innerHTML = "<p><br></p>"; }); }
    openAcc(body);
    body.addEventListener("click", function(e){ var a = e.target.closest && e.target.closest("a"); if (a) e.preventDefault(); var s = e.target.closest && e.target.closest("summary");
      if (s && inBody(s)){ e.preventDefault(); var r0 = s.getBoundingClientRect(); if (e.clientX > r0.right - 64){ var dt = s.parentNode; dt.open = !dt.open; } } });
    body.addEventListener("keydown", function(e){ var n = curEl(), s = n && n.closest && n.closest("summary"); if (!s || !inBody(s)) return;
      if (e.key === "Enter"){ e.preventDefault(); var dt = s.parentNode; dt.open = true; var b = dt.querySelector(":scope>.acc-b"); if (!b){ b = document.createElement("div"); b.className = "acc-b"; dt.appendChild(b); }
        var p = document.createElement("p"); p.innerHTML = "<br>"; b.insertBefore(p, b.firstChild); var r = document.createRange(); r.setStart(p, 0); r.collapse(true); var sl = window.getSelection(); sl.removeAllRanges(); sl.addRange(r); dirty(); }
      else if (e.key === " " && !e.isComposing){ e.preventDefault(); document.execCommand("insertText", false, " "); } });
    function rng(){ var s = window.getSelection(); return s && s.rangeCount ? s.getRangeAt(0) : null; }
    function inBody(n){ return n && (n === body || body.contains(n)); }
    function wrap(cls){ var r = rng(); if (!r || r.collapsed || !inBody(r.commonAncestorContainer)){ alert("먼저 바꿀 글자를 선택하세요."); return; } var sp = document.createElement("span"); sp.className = cls; sp.appendChild(r.extractContents()); r.insertNode(sp); dirty(); }
    function unwrap(){ var r = rng(); if (!r) return; var n = r.commonAncestorContainer; n = n.nodeType === 3 ? n.parentNode : n; var sp = n.closest && n.closest("span.red,span.blue"); if (sp && inBody(sp)){ while (sp.firstChild) sp.parentNode.insertBefore(sp.firstChild, sp); sp.remove(); dirty(); } }
    function row(){ var r = rng(); if (!r) return null; var n = r.startContainer; n = n.nodeType === 3 ? n.parentNode : n; var tr = n.closest && n.closest("tr"); return tr && inBody(tr) ? tr : null; }
    var lastR = null, colAll = false, pop = null;
    document.addEventListener("selectionchange", function(){ var r = rng(); if (r && inBody(r.commonAncestorContainer)) lastR = r.cloneRange(); });
    function restore(){ if (!lastR) return; body.focus(); var s = window.getSelection(); s.removeAllRanges(); s.addRange(lastR); }
    function curEl(){ var r = rng(); if (!r) return null; var n = r.startContainer; n = n.nodeType === 3 ? n.parentNode : n; return inBody(n) ? n : null; }
    function cell(){ var n = curEl(); var c = n && n.closest("td,th"); return c && inBody(c) ? c : null; }
    function selCells(){ var picked = $all(".ed-csel", body); if (picked.length) return picked; var r = rng(), c = cell(); if (!c) return []; var tb = c.closest("table");
      if (colAll){ var ix = c.cellIndex; return $all("tr", tb).map(function(tr){ return tr.cells[ix]; }).filter(Boolean); }
      var l = $all("td,th", tb).filter(function(x){ return r.intersectsNode(x); }); return l.length ? l : [c]; }
    function align(v){ var cs = selCells();
      if (cs.length){ cs.forEach(function(c){ c.style.textAlign = v === "left" ? "" : v; if (v === "left") c.classList.remove("c"); if (!c.getAttribute("style")) c.removeAttribute("style"); }); dirty(); return; }
      document.execCommand(v === "center" ? "justifyCenter" : v === "right" ? "justifyRight" : "justifyLeft"); dirty(); }
    function dropCols(tb){ var g = tb.querySelector("colgroup"); if (g) g.remove(); tb.style.tableLayout = ""; }
    function closePop(){ if (pop){ pop.remove(); pop = null; } }
    var NOTE_T = [["info", "파랑 · 안내", "참고로 알아 둘 내용", "안내"], ["tip", "초록 · 팁", "권장하는 방법, 요령", "팁"], ["warn", "노랑 · 주의", "틀리기 쉬운 것, 조심할 것", "주의"], ["danger", "빨강 · 중요", "반드시 지켜야 하는 것", "중요"]];
    function noteMenu(btn){ if (pop){ closePop(); return; } var n = curEl(), cur = n && n.closest(".note"); if (cur && !inBody(cur)) cur = null;
      pop = document.createElement("div"); pop.className = "ed-pop"; pop._btn = btn;
      pop.innerHTML = '<div class="ep-h">' + (cur ? "이 박스의 종류 바꾸기" : "넣을 박스 고르기") + '</div>' +
        NOTE_T.map(function(t){ return '<button type="button" data-nt="' + t[0] + '"><i class="sw ' + t[0] + '"></i><b>' + t[1] + '</b><small>' + t[2] + '</small></button>'; }).join("") +
        (cur ? '<div class="ep-h" style="margin-top:6px">박스 없애기</div><button type="button" data-nt="unbox"><b>박스만 없애기</b><small>글은 본문으로 남깁니다</small></button><button type="button" data-nt="del"><b>박스 통째로 삭제</b><small>안의 글도 함께 지웁니다</small></button>' : '');
      btn.parentNode.appendChild(pop); pop.style.left = btn.offsetLeft + "px"; pop.style.top = (btn.offsetTop + btn.offsetHeight + 4) + "px";
      pop.addEventListener("mousedown", function(e){ e.preventDefault(); });
      pop.addEventListener("click", function(e){ var b = e.target.closest("[data-nt]"); if (!b) return; var k = b.getAttribute("data-nt"); closePop(); restore();
        var def = NOTE_T.map(function(t){ return t[3]; });
        if (k === "del"){ if (cur && confirm("이 박스와 안의 글을 모두 삭제할까요?")){ cur.remove(); dirty(); } return; }
        if (k === "unbox"){ if (!cur) return; var nt = cur.querySelector(".nt"); if (nt) nt.remove(); var pp = document.createElement("p"); while (cur.firstChild) pp.appendChild(cur.firstChild); cur.parentNode.replaceChild(pp, cur); dirty(); return; }
        var t = NOTE_T.filter(function(x){ return x[0] === k; })[0];
        if (cur){ cur.className = "note " + k; var lb = cur.querySelector(".nt"); if (lb && def.indexOf(lb.textContent.trim()) >= 0) lb.textContent = t[3]; dirty(); }
        else { insertBlockHTML('<div class="note ' + k + '"><span class="nt">' + t[3] + '</span>내용을 입력하세요.</div><p><br></p>'); } });
    }
    document.addEventListener("mousedown", function(e){ if (pop && !pop.contains(e.target) && !(pop._btn && pop._btn.contains(e.target))) closePop(); });
    /* 열 경계선 끌어서 너비 조절 */
    var drag = null;
    function edge(e){ var c = e.target.closest && e.target.closest("td,th"); if (!c || !inBody(c)) return null; var b = c.getBoundingClientRect(); var tr = c.parentNode;
      if (b.right - e.clientX <= 5 && c.cellIndex < tr.cells.length - 1 && c.colSpan === 1) return c; if (e.clientX - b.left <= 5 && c.cellIndex > 0){ var pv = tr.cells[c.cellIndex - 1]; if (pv.colSpan === 1) return pv; } return null; }
    body.addEventListener("mousemove", function(e){ if (drag) return; body.style.cursor = edge(e) ? "col-resize" : ""; });
    body.addEventListener("mousedown", function(e){ var c = edge(e); if (!c) return; e.preventDefault(); var tb = c.closest("table"), first = null;
      $all("tr", tb).some(function(tr){ var ok = Array.prototype.every.call(tr.cells, function(x){ return x.colSpan === 1; }); if (ok) first = tr; return ok; }); if (!first) return;
      var ws = Array.prototype.map.call(first.cells, function(x){ return x.getBoundingClientRect().width; }), g = tb.querySelector("colgroup");
      if (!g || g.children.length !== ws.length){ if (g) g.remove(); g = document.createElement("colgroup"); ws.forEach(function(){ g.appendChild(document.createElement("col")); }); tb.insertBefore(g, tb.firstChild); }
      drag = { tb: tb, g: g, ws: ws, i: c.cellIndex, x: e.clientX, sum: ws.reduce(function(a, b){ return a + b; }, 0) }; });
    document.addEventListener("mousemove", function(e){ if (!drag) return; var d = e.clientX - drag.x, a = drag.ws[drag.i], b = drag.ws[drag.i + 1]; d = Math.max(40 - a, Math.min(b - 40, d));
      var ws = drag.ws.slice(); ws[drag.i] = a + d; ws[drag.i + 1] = b - d; drag.tb.style.tableLayout = "fixed";
      ws.forEach(function(w, k){ drag.g.children[k].style.width = (Math.round(w / drag.sum * 1000) / 10) + "%"; }); e.preventDefault(); });
    document.addEventListener("mouseup", function(){ if (drag){ drag = null; body.style.cursor = ""; dirty(); } });
    var A = {
      under: function(){ document.execCommand("underline"); },
      alL: function(){ align("left"); }, alC: function(){ align("center"); }, alR: function(){ align("right"); },
      colAll: function(){ colAll = !colAll; var b = $('[data-ed="colAll"]', host); b.textContent = colAll ? "정렬: 열 전체" : "정렬: 칸만"; b.classList.toggle("on", colAll); },
      colAdd: function(){ var c = cell(); if (!c){ alert("표 안의 칸을 먼저 클릭하세요."); return; } var tb = c.closest("table"), ix = c.cellIndex; dropCols(tb);
        $all("tr", tb).forEach(function(tr){ var ref = tr.cells[Math.min(ix, tr.cells.length - 1)]; var n = document.createElement(ref.tagName === "TH" ? "th" : "td"); n.innerHTML = ref.tagName === "TH" && tr.parentNode.tagName === "THEAD" ? "새 열" : "<br>"; tr.insertBefore(n, ref.nextSibling); }); dirty(); },
      colDel: function(){ var c = cell(); if (!c){ alert("지울 열의 칸을 먼저 클릭하세요."); return; } var tb = c.closest("table"), ix = c.cellIndex;
        if (c.parentNode.cells.length <= 1){ alert("마지막 열은 지울 수 없습니다."); return; } if (!confirm("이 열을 삭제할까요?")) return; dropCols(tb);
        $all("tr", tb).forEach(function(tr){ if (tr.cells[ix]) tr.cells[ix].remove(); }); dirty(); },
      fs: function(v){ restore(); if (v === "normal"){ var n = curEl(), sp = n && n.closest("span.fs-s,span.fs-l,span.fs-xl"); if (sp && inBody(sp)){ while (sp.firstChild) sp.parentNode.insertBefore(sp.firstChild, sp); sp.remove(); dirty(); } else alert("크기를 바꾼 글자 안을 클릭한 뒤 「보통」을 고르세요."); return; } wrap(v); },
      tw: function(v){ restore(); var c = cell(); if (!c){ alert("표 안의 칸을 먼저 클릭하세요."); return; } var tb = c.closest("table"), w = tb.closest(".tbl-w") || tb; w.style.width = v === "100" ? "" : v + "%"; tb.style.minWidth = v === "100" ? "" : "0"; [w, tb].forEach(function(x){ if (!x.getAttribute("style")) x.removeAttribute("style"); }); dirty(); },
      bold: function(){ document.execCommand("bold"); }, red: function(){ wrap("red"); }, blue: function(){ wrap("blue"); }, plain: unwrap,
      h2: function(){ document.execCommand("formatBlock", false, "h2"); }, h3: function(){ document.execCommand("formatBlock", false, "h3"); }, p: function(){ document.execCommand("formatBlock", false, "p"); },
      ul: function(){ document.execCommand("insertUnorderedList"); }, ol: function(){ document.execCommand("insertOrderedList"); },
      link: function(){ var r = rng(); if (!r || r.collapsed){ alert("링크를 걸 글자를 먼저 선택하세요."); return; } var saved = r.cloneRange();
        linkPicker(function(u){ body.focus(); var s = window.getSelection(); s.removeAllRanges(); s.addRange(saved); document.execCommand("createLink", false, u.trim()); dirty(); }); },
      unlink: function(){ document.execCommand("unlink"); },
      note: function(){ noteMenu($('[data-ed="note"]', host)); },
      acc: function(){ insertBlockHTML('<details class="acc" open data-edo="1"><summary>제목을 입력하세요</summary><div class="acc-b"><p>내용을 입력하세요.</p></div></details><p><br></p>'); },
      table: function(){ insertBlockHTML('<div class="tbl-w"><table class="t"><thead><tr><th>항목</th><th>내용</th></tr></thead><tbody><tr><td><br></td><td><br></td></tr></tbody></table></div><p><br></p>'); },
      rowAdd: function(){ var tr = row(); if (!tr){ alert("표 안의 칸을 먼저 클릭하세요."); return; } var n = tr.cloneNode(true); $all("td,th", n).forEach(function(c){ c.innerHTML = "<br>"; }); if (tr.parentNode.tagName === "THEAD"){ var tb = tr.closest("table").querySelector("tbody"); n = document.createElement("tr"); $all("th", tr).forEach(function(){ var td = document.createElement("td"); td.innerHTML = "<br>"; n.appendChild(td); }); tb.insertBefore(n, tb.firstChild); } else tr.parentNode.insertBefore(n, tr.nextSibling); dirty(); },
      rowDel: function(){ var tr = row(); if (!tr){ alert("지울 행의 칸을 먼저 클릭하세요."); return; } if (tr.parentNode.tagName === "THEAD"){ alert("머리글 행은 지울 수 없습니다."); return; } if (confirm("이 행을 삭제할까요?")){ tr.remove(); dirty(); } },
      undo: function(){ document.execCommand("undo"); }, redo: function(){ document.execCommand("redo"); },
      html: function(){ htmlMode = !htmlMode;
        if (htmlMode){ box.value = cleanHtml(body.innerHTML); body.style.display = "none"; box.style.display = "block"; }
        else { body.innerHTML = cleanHtml(box.value); openAcc(body); box.style.display = "none"; body.style.display = ""; }
        $all("[data-ed],[data-edsel]", host).forEach(function(b){ if (b.getAttribute("data-ed") !== "html") b.disabled = htmlMode; });
        $('[data-ed="html"]', host).textContent = htmlMode ? "화면으로 보기" : "HTML로 보기"; }
    };
    /* ---- 노션식 블록 편집: 커서 위치 유지 · 빈 자리 클릭 · 블록 핸들(끌기 / 위 / 아래 / 복제 / 삭제) ---- */
    var wrapEl = body.parentNode; if (getComputedStyle(wrapEl).position === "static") wrapEl.style.position = "relative";
    var hdl = document.createElement("div"); hdl.className = "blk-h"; hdl.style.display = "none";
    hdl.innerHTML = '<button type="button" class="bh-add" title="아래에 글 추가">+</button><button type="button" class="bh-drag" draggable="true" title="끌어서 옮기기 · 누르면 메뉴">⋮⋮</button>';
    wrapEl.appendChild(hdl);
    var bline = document.createElement("div"); bline.className = "blk-line"; bline.style.display = "none"; wrapEl.appendChild(bline);
    var curB = null, dragEl = null, bmenu = null, snaps = [], blockOp = false, dropAt = null;
    function isBlk(n){ return n && n.nodeType === 1 && n.parentNode && (n.parentNode === body || (n.parentNode.classList && (n.parentNode.classList.contains("acc-b") || n.parentNode.classList.contains("kv-cards")) && body.contains(n.parentNode))); }
    function blockOf(n){ while (n && n !== body && n !== document){ if (isBlk(n)) return n; n = n.parentNode; } return null; }
    function relR(el){ var a = el.getBoundingClientRect(), b = wrapEl.getBoundingClientRect(); return { top: a.top - b.top, left: a.left - b.left, w: a.width, h: a.height, bottom: a.bottom - b.top }; }
    function placeH(el){ curB = el; if (!el || htmlMode){ hdl.style.display = "none"; return; } var r = relR(el); hdl.style.display = ""; hdl.style.top = (r.top + 1) + "px"; hdl.style.left = Math.max(r.left - 46, 2 - wrapEl.getBoundingClientRect().left) + "px"; }
    // 표·안내 박스는 커서가 있는 블록 바로 아래에 넣는다(빈 줄이면 그 자리에)
    function insertBlockHTML(html){
      var r = lastR && inBody(lastR.startContainer) ? lastR : rng(), n = r && inBody(r.startContainer) ? r.startContainer : null, b = n ? blockOf(n.nodeType === 3 ? n.parentNode : n) : null;
      if (!b){ document.execCommand("insertHTML", false, html); dirty(); return; }
      snap(); var tmp = document.createElement("div"); tmp.innerHTML = html; var nodes = [].slice.call(tmp.childNodes), ref = b.nextSibling, lastN = null;
      nodes.forEach(function(c2){ b.parentNode.insertBefore(c2, ref); if (c2.nodeType === 1) lastN = c2; });
      if (emptyP(b)) b.remove();
      if (lastN && lastN.tagName === "P") caretIn(lastN, false); else if (lastN){ var q = lastN.querySelector("td,th,p"); if (q) caretIn(q, false); }
      dirty(); placeH(null);
    }
    function snap(){ snaps.push(body.innerHTML); if (snaps.length > 40) snaps.shift(); blockOp = true; }
    function caretIn(el, atEnd){ var r = document.createRange(); r.selectNodeContents(el); r.collapse(!atEnd); body.focus(); var s = window.getSelection(); s.removeAllRanges(); s.addRange(r); lastR = r.cloneRange(); }
    function emptyP(n){ return n && n.tagName === "P" && !n.textContent.trim() && !n.querySelector("img,a,table"); }
    function textBlk(n){ return n && /^(P|H2|H3|H4)$/.test(n.tagName); }
    function addBelow(el){ snap(); var p = document.createElement("p"); p.innerHTML = "<br>"; el.parentNode.insertBefore(p, el.nextSibling); caretIn(p, false); dirty(); placeH(p); }
    function moveB(el, dir){ var sib = dir < 0 ? el.previousElementSibling : el.nextElementSibling; if (!sib) return; snap(); if (dir < 0) el.parentNode.insertBefore(el, sib); else el.parentNode.insertBefore(sib, el); dirty(); placeH(el); el.scrollIntoView({ block: "nearest" }); }
    function dupB(el){ snap(); var cl = el.cloneNode(true); el.parentNode.insertBefore(cl, el.nextSibling); dirty(); placeH(cl); }
    function delB(el){ snap(); el.remove(); if (!body.children.length) body.innerHTML = "<p><br></p>"; dirty(); placeH(null); }
    body.addEventListener("mousemove", function(e){ if (dragEl || bmenu || htmlMode) return; var b = blockOf(e.target); if (b) placeH(b); });
    wrapEl.addEventListener("mouseleave", function(){ if (!dragEl && !bmenu) placeH(null); });
    body.addEventListener("input", function(){ blockOp = false; });
    hdl.addEventListener("mousedown", function(e){ if (!e.target.classList.contains("bh-drag")) e.preventDefault(); });
    hdl.querySelector(".bh-add").onclick = function(){ if (curB) addBelow(curB); };
    var dragBtn = hdl.querySelector(".bh-drag");
    function closeBM(){ if (bmenu){ bmenu.remove(); bmenu = null; } }
    dragBtn.onclick = function(){ var el = curB; if (!el) return; closeBM();
      bmenu = document.createElement("div"); bmenu.className = "ed-pop blk-menu";
      bmenu.innerHTML = [["up", "↑ 위로 옮기기"], ["down", "↓ 아래로 옮기기"], ["add", "+ 아래에 글 추가"], ["dup", "⧉ 복제"], ["del", "✕ 삭제"]].map(function(b){ return '<button type="button" data-bm="' + b[0] + '">' + b[1] + '</button>'; }).join("");
      wrapEl.appendChild(bmenu); var r = relR(el); bmenu.style.top = (r.top + 26) + "px"; bmenu.style.left = (r.left - 46) + "px";
      bmenu.addEventListener("mousedown", function(e){ e.preventDefault(); });
      bmenu.onclick = function(e){ var b = e.target.closest("[data-bm]"); if (!b) return; var k = b.dataset.bm; closeBM();
        if (k === "up") moveB(el, -1); else if (k === "down") moveB(el, 1); else if (k === "add") addBelow(el); else if (k === "dup") dupB(el); else if (k === "del" && confirm("이 블록을 삭제할까요?")) delB(el); }; };
    document.addEventListener("mousedown", function(e){ if (bmenu && !bmenu.contains(e.target) && !hdl.contains(e.target)) closeBM(); });
    dragBtn.addEventListener("dragstart", function(e){ if (!curB) { e.preventDefault(); return; } dragEl = curB; closeBM(); e.dataTransfer.effectAllowed = "move"; try { e.dataTransfer.setData("text/plain", ""); e.dataTransfer.setDragImage(dragEl, 12, 12); } catch(err){} dragEl.classList.add("blk-dragging"); });
    function dropTarget(e){ var n = document.elementFromPoint(e.clientX, e.clientY), b = n && body.contains(n) ? blockOf(n) : null;
      if (!b){ var kids = [].slice.call(body.children); if (kids.length && n === body){ b = kids[kids.length - 1]; var rr = b.getBoundingClientRect(); if (e.clientY < rr.bottom) return null; return b === dragEl ? null : { el: b, before: false }; } return null; }
      if (b === dragEl || dragEl.contains(b)) return null; var r = b.getBoundingClientRect(); return { el: b, before: e.clientY < r.top + r.height / 2 }; }
    wrapEl.addEventListener("dragover", function(e){ if (!dragEl) return; e.preventDefault(); e.dataTransfer.dropEffect = "move"; var t = dropTarget(e); dropAt = t;
      if (!t){ bline.style.display = "none"; return; } var r = relR(t.el); bline.style.display = ""; bline.style.top = ((t.before ? r.top : r.bottom) - 2) + "px"; bline.style.left = r.left + "px"; bline.style.width = r.w + "px"; });
    function endDrag(){ if (dragEl) dragEl.classList.remove("blk-dragging"); dragEl = null; dropAt = null; bline.style.display = "none"; }
    wrapEl.addEventListener("drop", function(e){ if (!dragEl) return; e.preventDefault(); var el = dragEl, t = dropAt; endDrag();
      if (t){ snap(); t.el.parentNode.insertBefore(el, t.before ? t.el : t.el.nextSibling); if (!el.getAttribute("class")) el.removeAttribute("class"); dirty(); placeH(el); } });
    dragBtn.addEventListener("dragend", endDrag);
    // 표·안내 박스·접기 블록 앞뒤나 문서 끝의 빈 자리를 누르면 그 자리에 글 쓸 줄을 만든다
    body.addEventListener("mousedown", function(e){
      var hostB = e.target; if (htmlMode || !(hostB === body || (hostB.classList && hostB.classList.contains("acc-b")))) return;
      var kids = [].slice.call(hostB.children), y = e.clientY, i;
      for (i = 0; i < kids.length; i++){ var r = kids[i].getBoundingClientRect(); if (y < r.top + r.height / 2) break; }
      var ref = kids[i] || null, prev = ref ? ref.previousElementSibling : kids[kids.length - 1];
      if (ref && prev && textBlk(ref) && textBlk(prev)) return;   // 글 사이는 기본 동작
      e.preventDefault();
      if (!ref && emptyP(prev)){ caretIn(prev, false); return; }
      if (ref && emptyP(ref)){ caretIn(ref, false); return; }
      if (prev && emptyP(prev)){ caretIn(prev, false); return; }
      snap(); var p = document.createElement("p"); p.innerHTML = "<br>"; hostB.insertBefore(p, ref); caretIn(p, false); dirty();
    });
    /* ---- 워드 수준 서식: 글자 색 · 형광펜 · 기울임 · 취소선 · 서식 지우기 · 들여쓰기 · 줄 간격 · 구분선
            표: 여러 칸 선택(끌기 · Shift+클릭) · 셀 병합 · 셀 분할 · 음영 · 세로 정렬 · 행/열 삽입·삭제 · 머리글 행 · 표 삭제 ---- */
    function edBtn(k){ return $('[data-ed="' + k + '"]', host); }
    function openPop(btn, html, onPick){ if (pop && pop._btn === btn){ closePop(); return; } closePop();
      pop = document.createElement("div"); pop.className = "ed-pop"; pop._btn = btn; pop.innerHTML = html;
      btn.parentNode.appendChild(pop); pop.style.left = Math.max(0, Math.min(btn.offsetLeft, btn.parentNode.clientWidth - 280)) + "px"; pop.style.top = (btn.offsetTop + btn.offsetHeight + 4) + "px";
      pop.addEventListener("mousedown", function(e){ if (!(e.target.closest && e.target.closest("input,select,label"))) e.preventDefault(); });
      pop.addEventListener("click", function(e){ var b = e.target.closest("[data-pk]"); if (!b) return; var el = pop, v = b.getAttribute("data-pk"); closePop(); restore(); onPick(v, el); });
    }
    var COLORS = [["", "기본"], ["red", "빨강", "var(--danger-700)"], ["blue", "파랑", "var(--accent-700)"], ["#15803d", "초록"], ["#c2410c", "주황"], ["#7e22ce", "보라"], ["#6b7280", "회색"]];
    var HLS = [["", "없음"], ["#fff3a3", "노랑"], ["#d9f99d", "연두"], ["#cffafe", "하늘"], ["#fce7f3", "분홍"], ["#e5e7eb", "회색"]];
    var SHADES = [["", "없음"], ["#f3f4f6", "연한 회색"], ["#e5e7eb", "회색"], ["#eff6ff", "연한 파랑"], ["#dbeafe", "파랑"], ["#ecfdf5", "연한 초록"], ["#fef9c3", "연한 노랑"], ["#fee2e2", "연한 빨강"], ["#fce7f3", "연한 분홍"]];
    function swatches(list, title){ return '<div class="ep-h">' + title + '</div><div class="sw-grid">' + list.map(function(c){ var col = c[2] || c[0];
      return '<button type="button" data-pk="' + c[0] + '" title="' + c[1] + '"><i class="sw2" style="' + (c[0] ? "background:" + col : "background:transparent;border-style:dashed") + '"></i><span>' + c[1] + '</span></button>'; }).join("") + '</div>'; }
    // 선택한 글자에 색 · 형광펜을 입힌다(v가 비어 있으면 뺀다)
    function paint(prop, v){ var r = rng(); if (!r || r.collapsed || !inBody(r.commonAncestorContainer)){ alert("먼저 바꿀 글자를 선택하세요."); return; }
      var isC = prop === "color", frag = r.extractContents();
      $all("span", frag).forEach(function(s){ s.style[prop] = ""; if (isC) s.classList.remove("red", "blue"); if (!s.getAttribute("style")) s.removeAttribute("style"); if (!s.getAttribute("class")) s.removeAttribute("class");
        if (!s.attributes.length){ while (s.firstChild) s.parentNode.insertBefore(s.firstChild, s); s.remove(); } });
      if (v){ var sp = document.createElement("span"); if (isC && (v === "red" || v === "blue")) sp.className = v; else sp.style[prop] = v; sp.appendChild(frag); r.insertNode(sp); }
      else { var anc = r.startContainer; anc = anc.nodeType === 3 ? anc.parentNode : anc; var a = anc.closest && anc.closest(isC ? "span.red,span.blue,span[style*='color']" : "span[style*='background']");
        r.insertNode(frag); if (a && inBody(a) && !a.textContent.replace(frag.textContent || "", "").trim()){ if (isC){ a.classList.remove("red", "blue"); a.style.color = ""; } else a.style.backgroundColor = ""; } }
      dirty(); }
    function blocksInSel(sel){ var r = rng(), n = curEl(); if (!n) return []; var list = r && !r.collapsed ? $all(sel, body).filter(function(b){ return r.intersectsNode(b) && !b.querySelector(sel.split(",").join(",")); }) : [];
      if (!list.length){ var b = n.closest(sel); if (b && inBody(b)) list = [b]; } return list; }
    function indentBy(d){ var n = curEl(); if (!n) return; var li = n.closest("li");
      if (li && inBody(li)){ document.execCommand(d > 0 ? "indent" : "outdent"); dirty(); return; }
      var cs = $all(".ed-csel", body), list = cs.length ? cs : blocksInSel("p,h2,h3,h4,td,th,.note"); if (!list.length) return; snap();
      list.forEach(function(b){ var prop = /^T[DH]$/.test(b.tagName) ? "paddingLeft" : "marginLeft", cur = parseFloat(b.style[prop]) || 0, nv = Math.max(0, Math.min(10, cur + d * 2));
        b.style[prop] = nv ? nv + "em" : ""; if (!b.getAttribute("style")) b.removeAttribute("style"); }); dirty(); }
    // 표 구조(병합 칸 포함)를 격자로 읽는다
    function grid(tb){ var rows = [].slice.call(tb.rows), g = [], pos = new Map();
      rows.forEach(function(tr, r){ g[r] = g[r] || []; var c = 0; [].forEach.call(tr.cells, function(cl){ while (g[r][c]) c++; var rs = cl.rowSpan || 1, cs = cl.colSpan || 1; pos.set(cl, { r: r, c: c, rs: rs, cs: cs });
        for (var i = 0; i < rs; i++) for (var j = 0; j < cs; j++) (g[r + i] = g[r + i] || [])[c + j] = cl; c += cs; }); });
      var W = 0; g.forEach(function(row){ if (row && row.length > W) W = row.length; }); return { rows: rows, g: g, pos: pos, W: W }; }
    function setSpan(x, k, v){ x[k] = v; if (v <= 1) x.removeAttribute(k === "colSpan" ? "colspan" : "rowspan"); }
    function normTable(tb){ var again = true; while (again){ again = false; var G = grid(tb);
      G.rows.some(function(tr, ri){ if (tr.cells.length) return false; G.pos.forEach(function(q, x){ if (q.r < ri && q.r + q.rs - 1 >= ri) setSpan(x, "rowSpan", q.rs - 1); }); tr.remove(); again = true; return true; }); } }
    function clearCsel(){ $all(".ed-csel", body).forEach(function(c){ c.classList.remove("ed-csel"); if (!c.getAttribute("class")) c.removeAttribute("class"); }); }
    function markRect(a, b){ var tb = a.closest("table"); if (!tb || tb !== b.closest("table")) return; var G = grid(tb), pa = G.pos.get(a), pb = G.pos.get(b);
      var r1 = Math.min(pa.r, pb.r), r2 = Math.max(pa.r + pa.rs, pb.r + pb.rs) - 1, c1 = Math.min(pa.c, pb.c), c2 = Math.max(pa.c + pa.cs, pb.c + pb.cs) - 1, ch = true, r, c, x, p;
      while (ch){ ch = false; for (r = r1; r <= r2; r++) for (c = c1; c <= c2; c++){ x = G.g[r] && G.g[r][c]; if (!x) continue; p = G.pos.get(x);
        if (p.r < r1){ r1 = p.r; ch = true; } if (p.c < c1){ c1 = p.c; ch = true; } if (p.r + p.rs - 1 > r2){ r2 = p.r + p.rs - 1; ch = true; } if (p.c + p.cs - 1 > c2){ c2 = p.c + p.cs - 1; ch = true; } } }
      clearCsel(); for (r = r1; r <= r2; r++) for (c = c1; c <= c2; c++){ x = G.g[r] && G.g[r][c]; if (x) x.classList.add("ed-csel"); } }
    var csStart = null;
    body.addEventListener("mousedown", function(e){ if (e.button !== 0 || htmlMode) return; var c = e.target.closest && e.target.closest("td,th"); if (c && !inBody(c)) c = null;
      if (c && e.shiftKey){ var c0 = cell(); if (c0 && c0 !== c && c0.closest("table") === c.closest("table")){ e.preventDefault(); markRect(c0, c); return; } }
      clearCsel(); csStart = c && !edge(e) ? c : null; });
    body.addEventListener("mouseover", function(e){ if (!csStart || !(e.buttons & 1)) return; var c = e.target.closest && e.target.closest("td,th"); if (!c || !inBody(c) || c === csStart) return;
      markRect(csStart, c); var s = window.getSelection(); if (s) s.removeAllRanges(); });
    document.addEventListener("mouseup", function(){ csStart = null; });
    function needCell(msg){ var cs = $all(".ed-csel", body), c = cs[0] || cell(); if (!c) alert(msg || "표 안의 칸을 먼저 클릭하세요."); return c; }
    function retag(x, tag){ var n = document.createElement(tag); [].forEach.call(x.attributes, function(a){ n.setAttribute(a.name, a.value); }); n.innerHTML = x.innerHTML; x.parentNode.replaceChild(n, x); return n; }
    function addRow(below){ var c = needCell(); if (!c) return; var tb = c.closest("table"), G = grid(tb), p = G.pos.get(c); snap(); clearCsel();
      var ri = below ? p.r + p.rs - 1 : p.r, ref = G.rows[ri], tr = document.createElement("tr"), seen = [], sec = ref.parentNode, toBody = below && sec.tagName === "THEAD" && !ref.nextElementSibling;
      var tag = (sec.tagName === "THEAD" && !toBody) ? "th" : "td";
      for (var cc = 0; cc < G.W; cc++){ var x = G.g[ri] && G.g[ri][cc], q = x && G.pos.get(x);
        if (q && !toBody && (below ? q.r + q.rs - 1 > ri : q.r < ri)){ if (seen.indexOf(x) < 0){ seen.push(x); setSpan(x, "rowSpan", q.rs + 1); } continue; }
        var n = document.createElement(tag); n.innerHTML = "<br>"; tr.appendChild(n); }
      if (toBody){ var tbd = tb.tBodies[0] || tb.appendChild(document.createElement("tbody")); tbd.insertBefore(tr, tbd.firstChild); }
      else sec.insertBefore(tr, below ? ref.nextSibling : ref);
      if (tr.cells[0]) caretIn(tr.cells[0], false); dirty(); }
    function addCol(right){ var c = needCell(); if (!c) return; var tb = c.closest("table"), G = grid(tb), p = G.pos.get(c); snap(); clearCsel(); dropCols(tb);
      var ci = right ? p.c + p.cs - 1 : p.c, seen = [];
      G.rows.forEach(function(tr, r){ var x = G.g[r] && G.g[r][ci]; if (!x){ var n0 = document.createElement("td"); n0.innerHTML = "<br>"; tr.appendChild(n0); return; }
        if (seen.indexOf(x) >= 0) return; seen.push(x); var q = G.pos.get(x);
        if (right ? q.c + q.cs - 1 > ci : q.c < ci){ setSpan(x, "colSpan", q.cs + 1); return; }
        var n = document.createElement(x.tagName); n.innerHTML = x.tagName === "TH" ? "새 열" : "<br>"; if (q.rs > 1) n.rowSpan = q.rs; x.parentNode.insertBefore(n, right ? x.nextSibling : x); });
      dirty(); }
    A.bold = function(){ document.execCommand("bold"); dirty(); };
    A.italic = function(){ document.execCommand("italic"); dirty(); };
    A.strike = function(){ document.execCommand("strikeThrough"); dirty(); };
    A.color = function(){ openPop(edBtn("color"), swatches(COLORS, "글자 색"), function(v){ paint("color", v); }); };
    A.hl = function(){ openPop(edBtn("hl"), swatches(HLS, "형광펜(글자 배경)"), function(v){ paint("backgroundColor", v); }); };
    A.clear = function(){ var r = rng(); if (!r || r.collapsed){ alert("서식을 지울 글자를 선택하세요."); return; } document.execCommand("removeFormat");
      var r2 = rng(); if (r2){ $all("span,u,s,strike,i,em,b,strong", body).filter(function(s){ return r2.intersectsNode(s) && !/^(nt|sub)$/.test(s.className); }).forEach(function(s){ while (s.firstChild) s.parentNode.insertBefore(s.firstChild, s); s.remove(); }); }
      dirty(); };
    A.indent = function(){ indentBy(1); }; A.outdent = function(){ indentBy(-1); };
    A.alJ = function(){ var cs = selCells(); if (cs.length){ cs.forEach(function(x){ x.style.textAlign = "justify"; }); dirty(); return; } document.execCommand("justifyFull"); dirty(); };
    A.lh = function(v){ restore(); var list = blocksInSel("p,li,h2,h3,h4,td,th"); if (!list.length){ alert("줄 간격을 바꿀 문단을 먼저 클릭하세요."); return; } snap();
      list.forEach(function(b){ b.style.lineHeight = v === "normal" ? "" : v; if (!b.getAttribute("style")) b.removeAttribute("style"); }); dirty(); };
    A.hr = function(){ insertBlockHTML("<hr><p><br></p>"); };
    A.table = function(){ openPop(edBtn("table"), '<div class="ep-h">표 넣기</div><div class="tb-pick"><label>행 <input type="number" name="r" value="3" min="1" max="40"></label><label>열 <input type="number" name="c" value="3" min="1" max="12"></label><label class="ck"><input type="checkbox" name="h" checked> 첫 행을 머리글로</label></div><button type="button" data-pk="ins" class="tb-ok"><b>표 넣기</b></button>', function(v, el){
      var R = Math.max(1, Math.min(40, +el.querySelector("[name=r]").value || 3)), C = Math.max(1, Math.min(12, +el.querySelector("[name=c]").value || 3)), H = el.querySelector("[name=h]").checked, i, j, h = "";
      if (H){ h += "<thead><tr>"; for (j = 0; j < C; j++) h += "<th>항목 " + (j + 1) + "</th>"; h += "</tr></thead>"; R = Math.max(1, R - 1); }
      h += "<tbody>"; for (i = 0; i < R; i++){ h += "<tr>"; for (j = 0; j < C; j++) h += "<td><br></td>"; h += "</tr>"; } h += "</tbody>";
      insertBlockHTML('<div class="tbl-w"><table class="t">' + h + '</table></div><p><br></p>'); }); };
    A.rowAbove = function(){ addRow(false); }; A.rowAdd = function(){ addRow(true); };
    A.colLeft = function(){ addCol(false); }; A.colAdd = function(){ addCol(true); };
    A.rowDel = function(){ var c = needCell("지울 행의 칸을 먼저 클릭하세요."); if (!c) return; var tb = c.closest("table"), G = grid(tb), p = G.pos.get(c), ri = p.r, tr = G.rows[ri];
      if (!confirm("이 행을 삭제할까요?")) return; snap(); clearCsel(); var seen = [];
      for (var cc = 0; cc < G.W; cc++){ var x = G.g[ri] && G.g[ri][cc]; if (!x || seen.indexOf(x) >= 0) continue; seen.push(x); var q = G.pos.get(x);
        if (q.rs > 1){ if (q.r < ri) setSpan(x, "rowSpan", q.rs - 1); else { var nr = G.rows[ri + 1], ref = null;
          [].some.call(nr.cells, function(y){ var qq = G.pos.get(y); if (qq && qq.c > q.c){ ref = y; return true; } return false; }); setSpan(x, "rowSpan", q.rs - 1); nr.insertBefore(x, ref); } } }
      var sec = tr.parentNode; tr.remove(); if (!sec.rows.length && sec.tagName === "THEAD") sec.remove(); if (!tb.rows.length) (tb.closest(".tbl-w") || tb).remove(); dirty(); };
    A.colDel = function(){ var c = needCell("지울 열의 칸을 먼저 클릭하세요."); if (!c) return; var tb = c.closest("table"), G = grid(tb), p = G.pos.get(c), ci = p.c;
      if (G.W <= 1){ alert("마지막 열은 지울 수 없습니다. 표 전체를 지우려면 「표 삭제」를 누르세요."); return; } if (!confirm("이 열을 삭제할까요?")) return; snap(); clearCsel(); dropCols(tb); var seen = [];
      G.rows.forEach(function(tr, r){ var x = G.g[r] && G.g[r][ci]; if (!x || seen.indexOf(x) >= 0) return; seen.push(x); var q = G.pos.get(x); if (q.cs > 1) setSpan(x, "colSpan", q.cs - 1); else x.remove(); });
      normTable(tb); dirty(); };
    A.merge = function(){ var cs = $all(".ed-csel", body); if (cs.length < 2){ alert("합칠 칸들을 마우스로 끌어서(또는 Shift+클릭으로) 선택한 뒤 누르세요."); return; }
      var tb = cs[0].closest("table"), G = grid(tb), r1 = 1e9, c1 = 1e9, r2 = -1, c2 = -1; snap();
      cs.forEach(function(x){ var p = G.pos.get(x); r1 = Math.min(r1, p.r); c1 = Math.min(c1, p.c); r2 = Math.max(r2, p.r + p.rs - 1); c2 = Math.max(c2, p.c + p.cs - 1); });
      var tl = G.g[r1][c1], parts = [];
      cs.forEach(function(x){ if (x === tl) return; if (x.textContent.trim() || x.querySelector("img,a")) parts.push(x.innerHTML); x.remove(); });
      if (parts.length) tl.innerHTML = (tl.textContent.trim() ? tl.innerHTML + "<br>" : "") + parts.join("<br>");
      setSpan(tl, "colSpan", c2 - c1 + 1); setSpan(tl, "rowSpan", r2 - r1 + 1); clearCsel(); normTable(tb); caretIn(tl, true); dirty(); };
    A.split = function(){ var c = needCell("나눌 칸을 먼저 클릭하세요."); if (!c) return; var tb = c.closest("table"), G = grid(tb), p = G.pos.get(c), r, cc;
      if (p.rs > 1 || p.cs > 1){ snap(); clearCsel(); c.removeAttribute("colspan"); c.removeAttribute("rowspan");
        for (r = p.r; r < p.r + p.rs; r++){ var tr = G.rows[r]; if (!tr) continue; for (cc = p.c; cc < p.c + p.cs; cc++){ if (r === p.r && cc === p.c) continue;
          var n = document.createElement(c.tagName), ref = null; n.innerHTML = "<br>";
          [].some.call(tr.cells, function(x){ var q = G.pos.get(x); if (q && q.r === r && q.c > cc){ ref = x; return true; } return false; }); tr.insertBefore(n, ref); } }
        dirty(); return; }
      var ans = prompt("이 칸을 몇 칸으로 나눌까요?\n· 좌우로 나누기: 숫자만 (예: 2)\n· 위아래로 나누기: 숫자 뒤에 「줄」 (예: 2줄)", "2"); if (ans == null) return;
      var k = Math.min(parseInt(ans, 10) || 0, 8), down = /줄|행|아래/.test(ans), i; if (k < 2) return; snap(); clearCsel();
      if (down){ var tr0 = G.rows[p.r], seen2 = [c], prevTr = tr0;
        for (cc = 0; cc < G.W; cc++){ var y = G.g[p.r][cc]; if (!y || seen2.indexOf(y) >= 0) continue; seen2.push(y); setSpan(y, "rowSpan", G.pos.get(y).rs + k - 1); }
        for (i = 1; i < k; i++){ var ntr = document.createElement("tr"), nc = document.createElement(c.tagName); nc.innerHTML = "<br>"; if (p.cs > 1) nc.colSpan = p.cs; ntr.appendChild(nc); tr0.parentNode.insertBefore(ntr, prevTr.nextSibling); prevTr = ntr; }
        dirty(); return; }
      dropCols(tb);
      for (i = 1; i < k; i++){ var n2 = document.createElement(c.tagName); n2.innerHTML = "<br>"; c.parentNode.insertBefore(n2, c.nextSibling); }
      var seen = [c];
      G.rows.forEach(function(tr, ri){ var x = G.g[ri] && G.g[ri][p.c]; if (!x || seen.indexOf(x) >= 0) return; seen.push(x); setSpan(x, "colSpan", (x.colSpan || 1) + k - 1); });
      dirty(); };
    A.shade = function(){ openPop(edBtn("shade"), swatches(SHADES, "셀 음영"), function(v){ var cs = selCells(); if (!cs.length){ alert("표 안의 칸을 먼저 클릭하세요."); return; } snap();
      cs.forEach(function(x){ x.style.backgroundColor = v; if (!x.getAttribute("style")) x.removeAttribute("style"); }); dirty(); }); };
    A.valign = function(){ openPop(edBtn("valign"), '<div class="ep-h">칸 안 세로 위치</div>' + [["top", "위"], ["middle", "가운데"], ["bottom", "아래"]].map(function(o){ return '<button type="button" data-pk="' + o[0] + '"><i class="sw2 va-' + o[0] + '"></i><span>' + o[1] + '</span></button>'; }).join(""), function(v){
      var cs = selCells(); if (!cs.length){ alert("표 안의 칸을 먼저 클릭하세요."); return; } snap(); cs.forEach(function(x){ x.style.verticalAlign = v === "top" ? "" : v; if (!x.getAttribute("style")) x.removeAttribute("style"); }); dirty(); }); };
    A.hdr = function(){ var c = needCell(); if (!c) return; var tb = c.closest("table"); snap(); clearCsel(); var th = tb.tHead;
      if (th && th.rows.length){ var tbd = tb.tBodies[0] || tb.appendChild(document.createElement("tbody"));
        [].slice.call(th.rows).reverse().forEach(function(tr){ [].slice.call(tr.cells).forEach(function(x){ retag(x, "td"); }); tbd.insertBefore(tr, tbd.firstChild); }); th.remove(); }
      else { var first = tb.rows[0]; if (!first) return; [].slice.call(first.cells).forEach(function(x){ retag(x, "th"); }); var nh = tb.createTHead(); nh.appendChild(first); }
      if (tb.rows[0] && tb.rows[0].cells[0]) caretIn(tb.rows[0].cells[0], true); dirty(); };
    A.tblDel = function(){ var c = needCell("지울 표 안의 칸을 먼저 클릭하세요."); if (!c) return; if (!confirm("이 표를 통째로 삭제할까요?")) return; snap(); var tb = c.closest("table"); (tb.closest(".tbl-w") || tb).remove(); dirty(); placeH(null); };
    // Tab: 표에서는 다음 칸(마지막 칸이면 행 추가), 목록에서는 들여쓰기
    body.addEventListener("keydown", function(e){ if (e.key !== "Tab" || htmlMode) return; var c = cell(), n = curEl();
      if (c){ e.preventDefault(); var tb = c.closest("table"), all = $all("td,th", tb), i = all.indexOf(c), nx = all[i + (e.shiftKey ? -1 : 1)];
        if (!nx && !e.shiftKey){ addRow(true); return; } if (nx) caretIn(nx, true); return; }
      if (n && n.closest("li")){ e.preventDefault(); indentBy(e.shiftKey ? -1 : 1); } });
    var htmlPrev = A.html; A.html = function(){ clearCsel(); htmlPrev(); };
    /* 카드형 표(.kv-card: 항목 이름 | 내용)에서도 행 · 열 버튼이 동작하게: 행 = 항목 줄, 열 = 카드 */
    function kvRow(){ var n = curEl(), d = n && n.closest && n.closest(".kv-card dl > div"); return d && inBody(d) ? d : null; }
    function kvOnly(){ return !$all(".ed-csel", body).length && !cell() && kvRow(); }
    (function(){ var o = {}; ["rowAbove", "rowAdd", "rowDel", "colLeft", "colAdd", "colDel", "shade", "merge", "split", "valign", "hdr"].forEach(function(k){ o[k] = A[k]; });
      function addKv(below){ var d = kvRow(); snap(); var n = document.createElement("div"); n.innerHTML = "<dt>항목</dt><dd><br></dd>"; d.parentNode.insertBefore(n, below ? d.nextSibling : d); caretIn(n.querySelector("dt"), false); dirty(); }
      function addCard(right){ var card = kvRow().closest(".kv-card"); snap(); var cl = card.cloneNode(true);
        $all("dd", cl).forEach(function(x){ x.innerHTML = "<br>"; }); var h = cl.querySelector("h4"); if (h) h.textContent = "새 항목";
        card.parentNode.insertBefore(cl, right ? card.nextSibling : card); caretIn(h || cl.querySelector("dd"), false); dirty(); }
      A.rowAbove = function(){ if (kvOnly()) addKv(false); else o.rowAbove(); };
      A.rowAdd = function(){ if (kvOnly()) addKv(true); else o.rowAdd(); };
      A.rowDel = function(){ if (!kvOnly()) return o.rowDel(); var d = kvRow(); if (!confirm("이 줄(항목)을 삭제할까요?")) return; snap(); var dl = d.parentNode; d.remove(); if (!dl.children.length){ var n = document.createElement("div"); n.innerHTML = "<dt>항목</dt><dd><br></dd>"; dl.appendChild(n); } dirty(); };
      A.colLeft = function(){ if (kvOnly()) addCard(false); else o.colLeft(); };
      A.colAdd = function(){ if (kvOnly()) addCard(true); else o.colAdd(); };
      A.colDel = function(){ if (!kvOnly()) return o.colDel(); var card = kvRow().closest(".kv-card"); if (!confirm("이 카드를 통째로 삭제할까요?")) return; snap(); var wrap = card.parentNode; card.remove(); if (!wrap.children.length) wrap.remove(); dirty(); placeH(null); };
      A.shade = function(){ if (!kvOnly()) return o.shade(); var d = kvRow(); openPop(edBtn("shade"), swatches(SHADES, "줄 음영"), function(v){ snap(); d.style.backgroundColor = v; if (!d.getAttribute("style")) d.removeAttribute("style"); dirty(); }); };
      ["merge", "split", "valign", "hdr"].forEach(function(k){ A[k] = function(){ if (kvOnly()){ alert("이 부분은 카드형 표(항목 이름 | 내용)라 셀 병합·분할·세로 정렬·머리글 행은 쓸 수 없습니다.\n· 줄 추가·삭제: ↑ 행 / ↓ 행 / 행 삭제\n· 카드 추가·삭제: ← 열 / → 열 / 열 삭제\n· 카드 옮기기: 카드 왼쪽의 ⋮⋮ 핸들"); return; } o[k](); }; });
    })();
    var nativeUndo = A.undo, nativeHtml = A.html;
    A.undo = function(){ if (blockOp && snaps.length){ body.innerHTML = snaps.pop(); if (!snaps.length) blockOp = false; dirty(); placeH(null); } else nativeUndo(); };
    A.html = function(){ nativeHtml(); placeH(null); closeBM(); };
    $all("[data-ed]", host).forEach(function(b){
      b.addEventListener("mousedown", function(e){ e.preventDefault(); });
      b.addEventListener("click", function(){ var k = b.getAttribute("data-ed"); if (k !== "html"){ if (lastR && inBody(lastR.startContainer)) restore(); else body.focus(); } if (A[k]) A[k](); });
    });
    $all("[data-edsel]", host).forEach(function(sl){ sl.addEventListener("change", function(){ var v = sl.value, k = sl.getAttribute("data-edsel"); sl.value = ""; if (v && A[k]) A[k](v); }); });
    st.getHtml = function(){ var t = document.createElement("template"); t.innerHTML = htmlMode ? box.value : body.innerHTML;
      $all("details[data-edo]", t.content).forEach(function(d){ d.removeAttribute("open"); d.removeAttribute("data-edo"); });
      $all(".ed-csel", t.content).forEach(function(c){ c.classList.remove("ed-csel"); if (!c.getAttribute("class")) c.removeAttribute("class"); }); return cleanHtml(t.innerHTML); };
    return st;
  }

  /* ---------- auth ---------- */
  function renderLogin(msg){
    app.innerHTML = '<div class="auth-screen"><div class="auth-card">' +
      '<img class="auth-logo" src="' + (window.LOGO_SRC || "") + '" alt="ConnectWave">' +
      '<h2 style="font-size:19px;margin-bottom:4px">HRM 노무관리파트 업무포털</h2>' +
      '<p class="hint" style="font-size:13px;margin:0 0 16px">회사 이메일 계정으로 로그인하세요.</p>' +
      (msg ? '<div class="banner danger" style="margin:0 0 12px">' + esc(msg) + '</div>' : '') +
      '<form id="lf"><input type="email" name="email" placeholder="이메일" autocomplete="username" required>' +
      '<input type="password" name="pw" placeholder="비밀번호" autocomplete="current-password" required>' +
      '<button class="btn primary" style="width:100%;justify-content:center" type="submit">로그인</button></form>' +
      '<p class="hint" style="font-size:12px;margin-top:14px">계정·권한은 노무관리파트 포털 관리자에게 요청하세요.</p></div></div>';
    $("#lf").addEventListener("submit", async function(e){
      e.preventDefault(); var fd = new FormData(e.target), b = $("button", e.target); b.disabled = true; b.textContent = "로그인 중…";
      var r = await sb.auth.signInWithPassword({ email: String(fd.get("email")).trim(), password: fd.get("pw") });
      if (r.error){ renderLogin(/Invalid login/i.test(r.error.message) ? "이메일 또는 비밀번호가 맞지 않습니다." : r.error.message); return; }
      boot();
    });
  }
  async function boot(){
    var s = await sb.auth.getSession();
    var sess = s.data && s.data.session;
    if (!sess){ renderLogin(); return; }
    var email = String(sess.user.email || "").toLowerCase();
    var a = await sb.from("portal_access").select("*").eq("email", email).maybeSingle();
    if (!a.data){
      // also try case-insensitive match
      var a2 = await sb.from("portal_access").select("*").ilike("email", email);
      a = { data: a2.data && a2.data[0] };
    }
    if (!a.data){
      app.innerHTML = '<div class="auth-screen"><div class="auth-card"><img class="auth-logo" src="' + (window.LOGO_SRC || "") + '" alt="">' +
        '<h2 style="font-size:18px">포털 접근 권한이 없습니다</h2><p class="hint" style="font-size:13px">' + esc(email) + ' 계정은 아직 업무포털에 등록되지 않았습니다. 노무관리파트 포털 관리자에게 권한을 요청하세요.</p>' +
        '<button class="btn" id="lo">로그아웃</button></div></div>';
      $("#lo").onclick = async function(){ await sb.auth.signOut(); renderLogin(); };
      return;
    }
    me = { email: email, name: a.data.name || email, team: a.data.team || "", perms: a.data.perms || {} };
    await loadAll();
    render();
  }
  async function loadAll(){
    var q = [
      sb.from("portal_staff").select("*").order("sort"),
      can("home.org", "read") ? sb.from("portal_org").select("*").order("sort") : null,
      can("home.calendar", "read") ? sb.from("portal_events").select("*").order("start_date") : null,
      can("home.faq", "read") ? sb.from("portal_faq").select("*").order("sort") : null,
      sb.from("portal_pages").select("id,cat,menu,grp,grp_sort,sort,parent,title,lead,updated_at,updated_by").order("grp_sort").order("sort")
    ];
    var r = await Promise.all(q.map(function(x){ return x || Promise.resolve({ data: [] }); }));
    S.staff = (r[0].data || []).filter(function(x){ return x.active !== false; });
    S.org = r[1].data || []; S.events = r[2].data || []; S.faq = r[3].data || []; S.pages = r[4].data || [];
    S.loaded = true;
  }

  /* ---------- routing / shell ---------- */
  function parseHash(){ var h = (location.hash || "#/").replace(/^#\/?/, ""); var p = h.split("/").map(decodeURIComponent); return p; }
  window.addEventListener("hashchange", function(){
    if (window.__editDirty && !confirm("수정 중인 내용을 저장하지 않고 이동할까요?")){ history.back(); return; }
    window.__editDirty = false; render();
  });
  // area: null = portal home; otherwise the title of the inner page (category, FAQ, 권한 관리)
  function shell(inner, area){
    return '<header class="hd"><div class="hd-in">' +
      '<a class="brand" href="#/"><img src="' + (window.LOGO_SRC || "") + '" alt="ConnectWave"><span class="sep"></span><span class="nm">HRM 노무관리파트 업무포털</span></a>' +
      (area ? '<span class="hd-area">› ' + esc(area) + '</span><a class="btn sm" href="#/" style="margin-left:8px">🏠 업무포털 홈</a>' : '') +
      '<div class="hd-r">' + (isAdmin() && area !== "권한 관리" ? '<a class="btn sm ghost" href="#/admin">권한 관리</a>' : '') +
      '<span class="who" title="' + esc(me.email) + '">' + esc(me.name) + (me.team ? " · " + esc(me.team) : "") + '</span>' + (can("att.automail", "read") ? '<button type="button" class="hd-ic" id="amIc" title="자동 메일">📨<b class="hd-badge" id="amBadge" hidden></b></button>' : '') + '<a class="hd-ic bear ask-ic" href="#/ask" title="질문하면 포털 자료를 표로 뽑아 줍니다">🔎<span>자료 뽑기</span></a><button type="button" class="hd-ic bear" id="megaBtn" title="전체 메뉴">🐻<span>전체 메뉴</span></button><button class="btn sm ghost" id="pwChg" title="내 로그인 비밀번호 바꾸기">비밀번호 변경</button><button class="btn sm" id="logout">로그아웃</button></div>' +
      '</div></header>' + inner;
  }
  function wireShell(){ var b = $("#logout"); if (b) b.onclick = async function(){ await sb.auth.signOut(); me = null; location.hash = "#/"; renderLogin(); }; var pw = $("#pwChg"); if (pw) pw.onclick = openPwChange;
    var mg = $("#megaBtn"); if (mg) mg.onclick = toggleMega; var ai = $("#amIc"); if (ai){ ai.onclick = function(){ toggleAmPop(ai); }; amBadgeRefresh(); } }
  // 내 비밀번호 바꾸기(로그인한 본인 계정). 근로감독 대시보드와 같은 계정이라 대시보드 비밀번호도 함께 바뀐다.
  function openPwChange(){
    var m = showModal('<h3>비밀번호 변경</h3><p class="hint" style="font-size:12.5px">' + esc(me.email) + ' 계정의 비밀번호를 바꿉니다. 근로감독 대시보드와 같은 계정이라 대시보드 비밀번호도 함께 바뀝니다.</p>' +
      '<form class="f" id="pwf"><label class="full">새 비밀번호 (8자 이상)<input type="password" name="p1" autocomplete="new-password" minlength="8" required></label><label class="full">새 비밀번호 확인<input type="password" name="p2" autocomplete="new-password" minlength="8" required></label>' +
      '<div class="form-actions"><button type="button" class="btn ghost" id="pwNo">취소</button><button class="btn primary">변경</button></div></form>', "mid");
    $("#pwNo", m).onclick = closeModal;
    $("#pwf", m).addEventListener("submit", async function(e){ e.preventDefault(); var fd = new FormData(e.target), p1 = String(fd.get("p1") || ""), p2 = String(fd.get("p2") || "");
      if (p1.length < 8){ alert("8자 이상으로 정하세요."); return; } if (p1 !== p2){ alert("두 칸의 비밀번호가 다릅니다."); return; }
      var r = await sb.auth.updateUser({ password: p1 }); if (r.error){ alert("바꾸지 못했습니다: " + r.error.message); return; }
      logp("home", "password", me.email); closeModal(); toast("비밀번호를 바꿨습니다. 다음 로그인부터 새 비밀번호를 쓰세요."); });
  }
  function render(){
    if (!me) return;
    window.onscroll = null;
    closeModal();
    var p = parseHash();
    if (p[0] === "c" && p[1]){
      var c = catById(p[1]);
      if (!c || !catVisible(c)){ location.hash = "#/"; return; }
      renderCategory(c, p[2], p[3]);
    } else if (p[0] === "admin" && isAdmin()){ renderAdmin(); }
    else if (p[0] === "faq" && can("home.faq", "read")){ renderFaqPage(p[1]); }
    else if (p[0] === "laws" && can("home.laws", "read")){ renderLawPage(); }
    else if (p[0] === "overview" && canChg()){ renderOverview(p[1]); }
    else if (p[0] === "automail" && can("att.automail", "read")){ renderAutoMailPage(p[1]); }
    else if (p[0] === "staff" && can("home.staff", "read")){ renderStaff(); }
    else if (p[0] === "ask"){ renderAsk(); return; }
    else renderHome();
    wireShell();
  }

  /* =====================================================================
     자료 뽑기 (#/ask) — 평소 말투 질문 → AI가 조회 조건(JSON)만 만들고 → 조회는 이 화면에서 권한대로
     AI에는 질문·오늘 날짜·자료 목록(칸 이름·선택지·조직 이름)만 보낸다. 직원 이름·기록 내용은 보내지 않는다.
     ===================================================================== */
  var ASK = { q: "", spec: null, res: null, busy: false, err: "", data: null, sent: null };
  var ASK_SKIP = { textarea: 1, caselinks: 1, stepsel: 1 };
  var ASK_ORGISH = { org: 1, team: 1, dept: 1, division: 1, hq: 1, office: 1, part: 1, company: 1, site: 1, utype: 1, position: 1, rank: 1, quarter: 1, ym: 1 };
  var ASK_OPS = { eq: "=", "in": "=", not_in: "≠", contains: "포함", gte: "≥", lte: "≤", empty: "비어 있음", not_empty: "값 있음" };
  var ASK_PM = { overlap: "기간 겹침", active_on: "기준일 진행 중", start_in: "시작일", end_in: "종료일" };
  function askQuarterRange(q){ var m = /^(\d{4})\s*-?\s*([1-4])\s*Q$/i.exec(String(q || "").trim()); if (!m) return null; var y = +m[1], s = (+m[2] - 1) * 3; return [y + "-" + pad(s + 1) + "-01", ymd(new Date(y, s + 3, 0))]; }
  function askLabel(l){ l = String(l || ""); return l.length > 12 ? l.replace(/\s*\(.*$/, "").trim() || l : l; }
  function askDefs(){
    function gen(id, cat, menu, def, list, dflt, note){
      var keys = def.fields.map(function(f){ return f[0]; }), hasS = keys.indexOf("start") >= 0;
      return { id: id, key: cat + "." + menu, title: def.title, note: note || "", href: "#/c/" + cat + "/" + menu,
        fields: def.fields.filter(function(f){ return !ASK_SKIP[f[2]] && f[0] !== "email"; }).map(function(f){ return [f[0], askLabel(f[1]), f[2] === "multi" ? "select" : f[2], Array.isArray(f[3]) ? f[3].filter(Boolean) : null]; }),
        period: hasS ? ["start", keys.indexOf("end") >= 0 ? "end" : "start"] : null,
        cols: def.gen && def.gen.cols ? [].concat.apply([], def.gen.cols.map(function(k){ return k === "_period" ? ["start", "end"] : k; })).filter(function(k){ return k[0] !== "_" || k === "_status"; }) : null,
        status: def.gen && def.gen.status === "period" ? function(d, p){ return p && p.mode === "active_on" && p.from ? pStatusAt(d, p.from) : pStatus(d); } : (list === "worktype" || list === "exception") ? function(d){ return wtStatus(d); } : null,
        load: async function(){ var r = await loadRecs(cat, menu); return r.filter(function(x){ return !list || (x.data.list || dflt || "") === list; }).map(function(x){ return x.data; }); } };
    }
    var L = [
      gen("leave", "leave", "status", REC_DEF.leave, null, null, "연차 외 휴가(출산전후휴가·배우자 출산휴가·유산사산·난임·가족돌봄·병가·무급·공가 등). 기간: start~end."),
      gen("absence", "absence", "status", REC_DEF.absence, null, null, "휴직(육아휴직 계열·가족돌봄휴직·질병휴직·무급휴직). 기간: start~end, 복직일 return_date."),
      gen("worktypes", "att", "worktypes", REC_DEF.worktypes, "worktype", "worktype", "근무형태(근로시간 단축자·단시간·고정근무·모바일 출퇴근·재택 예외). 기간: start~end."),
      gen("exceptions", "att", "worktypes", REC_DEF.exceptions, "exception", "worktype", "근무형태 예외 이력(새벽·야간, 시간외근로 예외 등). 기간: start~end."),
      gen("cases", "case", "cases", REC_DEF.cases, null, null, "사건(괴롭힘·성희롱·비위·노동위원회·산재). start=접수일, end=종결일."),
      gen("discipline", "case", "discipline", REC_DEF.discipline, null, null, "징계·포상 이력."),
      gen("agenda", "council", "agenda", REC_DEF.agenda, null, null, "노사협의회 안건."),
      gen("safety", "safety", "status", REC_DEF.safety, null, null, "산업안전보건 관리 항목."),
      gen("opinions", "advice", "opinions", REC_DEF.opinions, null, null, "노무 검토 의견."),
      gen("advance", "leave", "annual", REC_DEF.advance, "advance", null, "연차 선부여. start~end=사용 기한.")
    ];
    var v = gen("violations", "att", "violations", REC_DEF.violations, null, null, "분기별 근태 위반 조치 대상(분기 합계: 지각 횟수 late, 의무근로 미달 시간 short_h, 누락 횟수 missing). 분기 quarter 예: 2026-3Q. 기간 조건은 분기 시작~끝으로 판단.");
    v.period = ["_from", "_to"]; v.fields.push(["_from", "분기 시작일", "date", null], ["_to", "분기 종료일", "date", null]);
    v.cols = ["quarter", "name", "dept", "rank", "late", "short_h", "missing", "status"];
    var vload = v.load; v.load = async function(){ return (await vload()).map(function(d){ var r = askQuarterRange(d.quarter); return Object.assign({}, d, r ? { _from: r[0], _to: r[1] } : {}); }); };
    L.push(v);
    L.push({ id: "attmonth", key: "att.violations", title: "근태 월별 점검 결과", href: "#/c/att/violations",
      note: "근태 위반자 관리에 월별로 올린 점검 결과(제외 처리한 행은 뺌). kind가 의무 근로시간 미달·최대 근로시간 초과면 월 단위(short_h·over_h 시간), 지각·출퇴근 체크 누락이면 일 단위(date). 기간 조건은 월 시작~끝(일 단위는 그날)로 판단. 사람별 합계는 group_by [name, dept] + sum [short_h].",
      fields: [["ym", "연월", "text"], ["kind", "구분", "select", ["의무 근로시간 미달", "최대 근로시간 초과", "지각", "출퇴근 체크 누락"]], ["name", "성명", "text"], ["dept", "부서", "text"], ["site", "사업장", "text"], ["date", "근무일", "date"],
        ["actual", "실근로(h)", "number"], ["adj", "보정 후(h)", "number"], ["base", "기준(h)", "number"], ["short_h", "미달(h)", "number"], ["over_h", "초과(h)", "number"], ["late", "지각시간", "text"], ["start", "시작일", "date"], ["end", "종료일", "date"]],
      period: ["start", "end"], cols: ["ym", "kind", "name", "dept", "date", "short_h", "over_h", "late"],
      load: async function(){ if (ASK.att) return ASK.att; var r = await sb.from("portal_att_months").select("year,month,site,late,missing,under,over"); if (r.error) throw r.error; var out = [];
        (r.data || []).forEach(function(m){ var ym = m.year + "-" + pad(m.month), s = ym + "-01", e = ymd(new Date(m.year, m.month, 0));
          ["under", "over", "late", "missing"].forEach(function(k){ live(m[k]).forEach(function(x){ var d = Object.assign({}, x, { ym: ym, kind: RES_DEF[k][0], site: m.site }); delete d.k; delete d.ex;
            if (d.date){ d.start = d.end = String(d.date).slice(0, 10); } else { d.start = s; d.end = e; } out.push(d); }); }); });
        ASK.att = out; return out; } });
    L.push({ id: "staff", key: "home.staff", title: "재직자 현황", href: "#/staff", note: "인원 현황(재직·퇴사). _st 상태, join 입사일, last_day 마지막 근로일. 기간 조건 없음(날짜는 filters gte/lte로).",
      fields: STAFF_COLS.map(function(c){ return c[0] === "_st" ? ["_st", "상태", "select", ["재직", "휴직", "퇴직"]] : [c[0], c[1], c[0] === "join" || c[0] === "last_day" ? "date" : "text"]; }), period: null,
      cols: ["_st", "emp_id", "target", "org", "team", "position", "join", "last_day"],
      load: async function(){ await loadRecs("home", "staff"); return staffRecs().map(function(x){ return Object.assign({}, x.data, { _st: staffStatus(x.data) }); }); } });
    return L.filter(function(s){ return can(s.key, "read"); });
  }
  function askVal(d, k){ var v = d[k]; return v == null ? "" : Array.isArray(v) ? v.join(", ") : String(v).trim(); }
  function askCmp(a, b){ var re = /^-?\d+(\.\d+)?$/; if (re.test(a) && re.test(b)) return parseFloat(a) - parseFloat(b); return a < b ? -1 : a > b ? 1 : 0; }
  function askTest(d, f){
    var v = askVal(d, f.field), vs = (f.values || []).map(function(s){ return String(s).trim(); }), parts = v.split(/\s*,\s*/);
    function hit(x){ return x === v || parts.indexOf(x) >= 0 || (f.field === "_st" && v.indexOf(x) === 0); }
    switch (f.op){
      case "eq": case "in": return vs.some(hit);
      case "not_in": return !vs.some(hit);
      case "contains": return vs.some(function(x){ return v.toLowerCase().indexOf(x.toLowerCase()) >= 0; });
      case "gte": return v !== "" && askCmp(v, vs[0] || "") >= 0;
      case "lte": return v !== "" && askCmp(v, vs[0] || "") <= 0;
      case "empty": return v === "";
      case "not_empty": return v !== "";
    }
    return true;
  }
  function askInPeriod(d, src, p){
    if (!p || p.mode === "none" || !src.period) return true;
    if (d.prior) return false; // 입사 전(타사) 사용 기록은 기간 조회에서 뺀다
    var s = askVal(d, src.period[0]), e0 = askVal(d, src.period[1]), e = e0 || (d.ended ? s : "9999-12-31");
    if (!s) return false;
    var from = p.from || "0000-01-01", to = p.to || p.from || "9999-12-31";
    if (p.mode === "overlap") return s <= to && e >= from;
    if (p.mode === "active_on") return s <= from && e >= from && !(d.ended && !e0);
    if (p.mode === "start_in") return s >= from && s <= to;
    if (p.mode === "end_in") return !!e0 && e0 >= from && e0 <= to;
    return true;
  }
  async function askData(){
    if (ASK.data) return ASK.data;
    var defs = askDefs(), rows = {};
    await Promise.all(defs.map(async function(s){ try { rows[s.id] = await s.load(); } catch (e){ rows[s.id] = []; } }));
    ASK.data = { defs: defs, rows: rows }; return ASK.data;
  }
  // AI에 보내는 자료 목록: 자료 이름·칸 이름·선택지, 조직·분기 같은 칸의 값 목록만(사람 이름·날짜·내용 없음)
  function askCatalog(D){
    return D.defs.map(function(s){ var rows = D.rows[s.id] || [];
      return { id: s.id, title: s.title, note: s.note, period: s.period ? s.period.join("~") : "", fields: s.fields.map(function(f){
        var vals = f[3] ? f[3].slice() : [];
        if (!vals.length && ASK_ORGISH[f[0]]){ var seen = {}; rows.forEach(function(d){ var v = askVal(d, f[0]); if (v && v.length <= 40) seen[v] = 1; }); vals = Object.keys(seen).sort().slice(0, 80); }
        return { key: f[0], label: f[1], type: f[2], values: vals }; }).concat(s.status ? [{ key: "_status", label: "상태", type: "select", values: ["예정", "진행 중", "적용 중", "종료"] }] : []) }; });
  }
  function askRun(spec, D){
    var by = {}; D.defs.forEach(function(s){ by[s.id] = s; });
    var rows = [], used = [], warn = [];
    (spec.queries || []).forEach(function(q){
      var src = by[q.source]; if (!src){ warn.push("볼 권한이 없거나 없는 자료: " + q.source); return; }
      var known = {}; src.fields.forEach(function(f){ known[f[0]] = 1; }); known._status = 1;
      var fl = (q.filters || []).filter(function(f){ if (known[f.field]) return true; warn.push(src.title + "에 「" + f.field + "」 칸이 없어 그 조건은 뺐습니다."); return false; });
      (D.rows[src.id] || []).forEach(function(d0){ var d = Object.assign({}, d0); if (src.status) d._status = src.status(d, q.period);
        if (!askInPeriod(d, src, q.period)) return; if (!fl.every(function(f){ return askTest(d, f); })) return; d._src = src.title; rows.push(d); });
      if (used.indexOf(src) < 0) used.push(src);
    });
    var lab = { _src: "자료", _status: "상태", _count: "건수" }; used.forEach(function(s){ s.fields.forEach(function(f){ if (!lab[f[0]]) lab[f[0]] = f[1]; }); });
    var gb = (spec.group_by || []).filter(function(k){ return lab[k]; }), sm = (spec.sum || []).filter(function(k){ return lab[k]; }), cols;
    if (gb.length){
      var g = {}, order = [];
      rows.forEach(function(d){ var k = gb.map(function(c){ return askVal(d, c); }).join("\u0001"); if (!g[k]){ g[k] = { _count: 0 }; gb.forEach(function(c){ g[k][c] = askVal(d, c); }); sm.forEach(function(c){ g[k][c] = 0; }); order.push(k); }
        g[k]._count++; sm.forEach(function(c){ g[k][c] = Math.round((g[k][c] + (parseFloat(askVal(d, c)) || 0)) * 100) / 100; }); });
      rows = order.map(function(k){ return g[k]; }); cols = gb.concat(["_count"], sm);
    } else {
      cols = (spec.columns || []).filter(function(k){ return lab[k]; });
      if (!cols.length){ cols = []; used.forEach(function(s){ (s.cols || s.fields.slice(0, 7).map(function(f){ return f[0]; })).forEach(function(k){ if (cols.indexOf(k) < 0 && lab[k]) cols.push(k); }); }); }
      if (used.length > 1 && cols.indexOf("_src") < 0) cols.unshift("_src");
    }
    var sf = spec.sort && lab[spec.sort.field] ? spec.sort.field : (gb.length ? "_count" : (used[0] && used[0].period ? used[0].period[0] : "")), dir = spec.sort && spec.sort.field && lab[spec.sort.field] ? spec.sort.dir : (gb.length ? "desc" : "asc");
    if (sf) rows.sort(function(a, b){ var r = askCmp(askVal(a, sf), askVal(b, sf)); return dir === "desc" ? -r : r; });
    return { rows: rows, cols: cols, lab: lab, used: used, warn: warn };
  }
  function askHistKey(){ return "hrm-ask-" + (me && me.email || ""); }
  function askStore(){ try { return JSON.parse(localStorage.getItem(askHistKey()) || "{}"); } catch (e){ return {}; } }
  function askSave(o){ try { localStorage.setItem(askHistKey(), JSON.stringify(o)); } catch (e){} }
  function askRemember(q, spec, fav){ var o = askStore(); o.recent = [q].concat((o.recent || []).filter(function(x){ return x !== q; })).slice(0, 8);
    if (fav){ o.fav = (o.fav || []).filter(function(x){ return x.q !== q; }); o.fav.unshift({ q: q, spec: spec }); o.fav = o.fav.slice(0, 20); } askSave(o); }
  function askChips(spec, D){
    var by = {}; D.defs.forEach(function(s){ by[s.id] = s; });
    return (spec.queries || []).map(function(q, qi){ var src = by[q.source], lab = {}; if (src) src.fields.forEach(function(f){ lab[f[0]] = f[1]; }); lab._status = "상태";
      var h = '<div class="ask-q"><b class="ask-src">' + esc(src ? src.title : q.source) + '</b>';
      (q.filters || []).forEach(function(f, fi){ h += '<span class="ask-chip">' + esc(lab[f.field] || f.field) + ' ' + ASK_OPS[f.op] + (f.values && f.values.length ? ' ' + esc(f.values.join(", ")) : '') + '<button type="button" data-xq="' + qi + '" data-xf="' + fi + '" title="이 조건 빼기">✕</button></span>'; });
      if (q.period && q.period.mode !== "none"){ var one = q.period.mode === "active_on";
        h += '<span class="ask-chip per">' + ASK_PM[q.period.mode] + ' <input type="date" data-pq="' + qi + '" data-pk="from" value="' + esc(q.period.from || "") + '">' + (one ? '' : ' ~ <input type="date" data-pq="' + qi + '" data-pk="to" value="' + esc(q.period.to || "") + '">') + '<button type="button" data-xp="' + qi + '" title="기간 조건 빼기">✕</button></span>'; }
      if (!(q.filters || []).length && !(q.period && q.period.mode !== "none")) h += '<span class="hint">조건 없음(전체)</span>';
      return h + '</div>'; }).join("");
  }
  async function renderAsk(){
    app.innerHTML = shell('<div class="cat-head"><div class="crumb"><a href="#/">홈</a> › 자료 뽑기</div><h1><span>🔎</span>자료 뽑기</h1>' +
      '<p class="hint" style="margin:4px 0 14px;font-size:13px">보고 싶은 자료를 평소 말투로 적으면 AI가 조회 조건으로 바꾸고, 이 화면에서 바로 표로 뽑습니다. AI에는 <b>질문과 자료·칸 이름 목록만</b> 보내고 직원 기록은 보내지 않습니다. 결과는 내 메뉴 권한 안에서만 나옵니다.</p></div>' +
      '<div class="cat-wrap"><div class="cat-main ask"><form id="askF" class="ask-box"><textarea id="askQ" rows="2" maxlength="500" placeholder="예: 2026년 1월부터 11월까지 출산전후휴가·육아휴직 사용자 전체 현황">' + esc(ASK.q) + '</textarea><button class="btn primary" id="askGo">뽑기</button></form>' +
      '<div class="ask-ex" id="askEx"></div><div id="askOut"></div></div></div>', "자료 뽑기");
    wireShell();
    var ex = ["CC사업부 육아휴직 현황", "2026-11-30 기준 휴직자 현황", "2026년 1월부터 11월까지 출산전후휴가·육아휴직 사용자 전체", "2026년 3분기 의무근로시간 미달자 명단", "올해 사업부별 휴가 유형별 건수", "현재 근로시간 단축 중인 사람"];
    function drawEx(){ var o = askStore();
      $("#askEx").innerHTML = '<span class="hint">예시</span>' + ex.map(function(q){ return '<button type="button" class="chip-btn" data-ex="' + esc(q) + '">' + esc(q) + '</button>'; }).join("") +
        ((o.fav || []).length ? '<span class="ask-br"></span><span class="hint">⭐ 즐겨찾기</span>' + o.fav.map(function(f, i){ return '<span class="chip-btn fav"><button type="button" data-fav="' + i + '" title="AI를 다시 부르지 않고 저장한 조건으로 바로 뽑습니다">' + esc(f.q) + '</button><button type="button" data-fdel="' + i + '" title="즐겨찾기에서 빼기">✕</button></span>'; }).join("") : '') +
        ((o.recent || []).length ? '<span class="ask-br"></span><span class="hint">최근</span>' + o.recent.map(function(q){ return '<button type="button" class="chip-btn ghost" data-ex="' + esc(q) + '">' + esc(q) + '</button>'; }).join("") : '');
      $("#askEx").querySelectorAll("[data-ex]").forEach(function(b){ b.onclick = function(){ $("#askQ").value = b.dataset.ex; ask(); }; });
      $("#askEx").querySelectorAll("[data-fav]").forEach(function(b){ b.onclick = async function(){ var f = askStore().fav[+b.dataset.fav]; if (!f) return; ASK.q = f.q; $("#askQ").value = f.q; ASK.spec = JSON.parse(JSON.stringify(f.spec)); ASK.err = ""; ASK.data = null; ASK.att = null; await askData(); drawOut(); }; });
      $("#askEx").querySelectorAll("[data-fdel]").forEach(function(b){ b.onclick = function(){ var o2 = askStore(); o2.fav.splice(+b.dataset.fdel, 1); askSave(o2); drawEx(); }; });
    }
    async function ask(){
      var q = $("#askQ").value.trim(); if (!q || ASK.busy) return;
      ASK.q = q; ASK.busy = true; ASK.err = ""; ASK.spec = null; drawOut();
      try {
        ASK.data = null; ASK.att = null; var D = await askData();
        if (!D.defs.length) throw new Error("조회할 수 있는 메뉴 권한이 없습니다.");
        var cat = askCatalog(D); ASK.sent = { question: q, today: todayStr(), catalog: cat };
        var r = await sb.functions.invoke("data-query", { body: ASK.sent });
        if (r.error){ var msg = ""; try { msg = (await r.error.context.json()).error; } catch (e){} throw new Error(msg || "자료 뽑기 서버 함수를 부르지 못했습니다(관리자: data-query 함수 배포 확인)."); }
        if (!r.data || r.data.error) throw new Error((r.data && r.data.error) || "응답이 비어 있습니다.");
        ASK.spec = r.data.spec; askRemember(q);
        logp("home.ask", "ask", q.slice(0, 200));
      } catch (e){ ASK.err = e.message || String(e); }
      ASK.busy = false; drawEx(); drawOut();
    }
    function drawOut(){
      var o = $("#askOut"); if (!o) return;
      if (ASK.busy){ o.innerHTML = '<div class="ask-msg">⏳ 질문을 조회 조건으로 바꾸는 중입니다…</div>'; return; }
      if (ASK.err){ o.innerHTML = '<div class="ask-msg bad">' + esc(ASK.err) + '</div>'; return; }
      var sp = ASK.spec; if (!sp){ o.innerHTML = ""; return; }
      var D = ASK.data, R = sp.understood && (sp.queries || []).length ? askRun(sp, D) : null;
      var h = '<div class="ask-msg' + (sp.understood ? '' : ' warn') + '">🤖 ' + esc(sp.message || "") + '</div>';
      if (R){
        h += '<div class="ask-cond"><div class="ask-cond-h"><b>조회 조건</b><span class="hint">✕로 조건을 빼거나 날짜를 바꾸면 바로 다시 뽑습니다(AI를 다시 부르지 않음).</span></div>' + askChips(sp, D) + '</div>';
        if (R.warn.length) h += '<div class="ask-msg warn">' + R.warn.map(esc).join("<br>") + '</div>';
        h += '<div class="ask-res-h"><h3>' + esc(sp.title || "결과") + ' <small>' + R.rows.length + '건' + (R.rows.length > 1000 ? ' (화면에는 1,000건까지)' : '') + '</small></h3><div class="ask-act">' +
          R.used.map(function(s){ return '<a class="btn sm ghost" href="' + s.href + '">' + esc(s.title) + ' 메뉴로 ↗</a>'; }).join("") +
          '<button class="btn sm ghost" id="askFav">⭐ 즐겨찾기</button><button class="btn sm primary" id="askXls"' + (R.rows.length ? '' : ' disabled') + '>엑셀 내려받기</button></div></div>';
        h += '<div class="tbl-box"><table class="rec compact"><thead><tr>' + R.cols.map(function(c){ return '<th>' + esc(R.lab[c]) + '</th>'; }).join("") + '</tr></thead><tbody>' +
          (R.rows.length ? R.rows.slice(0, 1000).map(function(d){ return '<tr>' + R.cols.map(function(c){ var v = askVal(d, c); return '<td' + (c === "_count" || /_h$|^days$/.test(c) ? ' class="n"' : '') + '>' + (c === "_status" && v ? '<span class="badge ' + (v === "종료" ? "neutral" : v === "예정" ? "info" : "good") + '">' + esc(v) + '</span>' : esc(v)) + '</td>'; }).join("") + '</tr>'; }).join("")
            : '<tr><td colspan="' + R.cols.length + '" class="hint" style="padding:18px">조건에 맞는 기록이 없습니다.</td></tr>') + '</tbody></table></div>';
      }
      if (ASK.sent) h += '<details class="ask-sent"><summary>AI에 보낸 정보 보기</summary><pre>' + esc("질문: " + ASK.sent.question + "\n오늘 날짜: " + ASK.sent.today + "\n\n자료 목록:\n" + ASK.sent.catalog.map(function(s){ return "■ " + s.title + "\n" + s.fields.map(function(f){ return "  - " + f.label + (f.values.length ? ": " + f.values.join(", ") : ""); }).join("\n"); }).join("\n")) + '</pre></details>';
      o.innerHTML = h;
      o.querySelectorAll("[data-xf]").forEach(function(b){ b.onclick = function(){ sp.queries[+b.dataset.xq].filters.splice(+b.dataset.xf, 1); drawOut(); }; });
      o.querySelectorAll("[data-xp]").forEach(function(b){ b.onclick = function(){ sp.queries[+b.dataset.xp].period = { mode: "none", from: "", to: "" }; drawOut(); }; });
      o.querySelectorAll("[data-pq]").forEach(function(i){ i.onchange = function(){ var p = sp.queries[+i.dataset.pq].period; p[i.dataset.pk] = i.value; if (p.mode === "active_on") p.to = i.value; drawOut(); }; });
      var fv = $("#askFav"); if (fv) fv.onclick = function(){ askRemember(ASK.q, sp, true); drawEx(); toast("즐겨찾기에 저장했습니다. 다음부터는 AI를 부르지 않고 바로 뽑습니다."); };
      var xb = $("#askXls"); if (xb) xb.onclick = function(){ var name = (sp.title || "자료 뽑기").replace(/[\\/:*?"<>|]/g, " ").slice(0, 60);
        var aoa = [R.cols.map(function(c){ return R.lab[c]; })].concat(R.rows.map(function(d){ return R.cols.map(function(c){ var v = askVal(d, c); return (c === "_count" || /_h$|^days$/.test(c)) && v !== "" && !isNaN(+v) ? +v : v; }); }));
        if (window.XLSX){ var ws = XLSX.utils.aoa_to_sheet(aoa), wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "결과"); XLSX.writeFile(wb, name + "_" + todayStr() + ".xlsx"); }
        else downloadCsv(name, R.cols.map(function(c, i){ return [R.lab[c], function(r){ return r[i]; }]; }), aoa.slice(1));
        logp("home.ask", "export", (sp.title || "") + " " + R.rows.length + "건"); };
    }
    $("#askF").onsubmit = function(e){ e.preventDefault(); ask(); };
    $("#askQ").onkeydown = function(e){ if (e.key === "Enter" && !e.shiftKey){ e.preventDefault(); ask(); } };
    drawEx();
    if (ASK.spec && !ASK.data) await askData();
    drawOut();
  }

  /* =====================================================================
     HOME
     ===================================================================== */
  var calY, calM, calSel = null, faqCat = "전체", orgQuery = "";
  function renderHome(){
    var now = new Date(); if (calY == null){ calY = now.getFullYear(); calM = now.getMonth(); }
    var h = '<main class="home">' +
      '<div class="home-hero"><div><h1>HRM 노무관리파트 업무포털</h1><div class="sub">' + now.getFullYear() + "년 " + (now.getMonth() + 1) + "월 " + now.getDate() + "일 (" + DOW[now.getDay()] + ') · ' + esc(me.name) + '님, 안녕하세요.</div></div></div>';
    var showOrg = can("home.org", "read"), showCal = can("home.calendar", "read"), showFaq = can("home.faq", "read"), showChg = canChg();
    if (showOrg || showFaq){
      h += '<div class="duo' + (showOrg && showFaq ? '' : ' one') + '">' + (showOrg ? '<section class="card2 orgc" id="orgSec"></section>' : '') +
        (showFaq ? '<section class="card2 faqc" id="faqCard"></section>' : '') + '</div>';
    }
    if (showCal || showChg){
      h += '<div class="trio' + (showCal && showChg ? '' : ' solo') + '">' +
        (showCal ? '<section class="card2" id="calCard"></section><section class="card2" id="todoCard"></section>' : '') +
        (showChg ? '<section class="card2 chgc" id="chgCard"></section>' : '') + '</div>';
    }
    var cats = CATS.filter(catVisible);
    h += '<section style="margin-top:26px"><div class="sec-h"><h2>업무 카테고리</h2></div><div class="cats">' +
      (cats.length ? cats.map(catCard).join("") : '<p class="hint">열람 가능한 카테고리가 없습니다.</p>') + '</div></section>';
    if (can("home.laws", "read")) h += '<section style="margin-top:26px" id="lawSec"><div class="sec-h"><h2>⚖️ 법령정보</h2></div><p class="hint">불러오는 중…</p></section>';
    h += '<div class="footer-note">HRM팀 노무관리파트 · 권한이 없는 메뉴와 카테고리는 표시되지 않습니다.</div></main>';
    app.innerHTML = shell(h, null);
    if (showOrg) renderOrg();
    if (showCal){ calRefresh(); }
    if (showFaq) renderFaq();
    if (can("home.laws", "read")) renderLawHome();
    settleHomeAlert().catch(function(){});
    if (showChg){ renderChg(); loadChanges().then(function(){ if ($("#chgCard")){ renderChg(); if (showCal) renderCal(); } }); }
  }

  /* ---------- 이달의 근무형태 변경 알림 (근무형태 현황 · 휴직 · 휴가 기록의 시작/종료일) ---------- */
  var CHG = null;
  var CHG_LABEL = { "근로시간 단축자": "근로시간 단축", "재택근무 예외자": "재택근무 예외", "모바일 출퇴근": "모바일 출퇴근", "단시간근로자": "단시간근로", "고정근무자": "고정근무" };
  function canChg(){ return can("att.worktypes", "read") || can("absence.status", "read") || can("leave.status", "read"); }
  function addDay(s, n){ var d = parseD(s); if (!d) return ""; d.setDate(d.getDate() + n); return ymd(d); }
  async function loadChanges(){
    async function get(cat, menu){ try { return await loadRecs(cat, menu); } catch(e){ return []; } }
    var out = [];
    function push(x, date, kind, cls, label, href){
      var d = x.data || {}; if (!date) return;
      out.push({ date: date, kind: kind, cls: cls, label: label, name: d.target || d.name || "", org: [d.org, d.team].filter(Boolean).join(" ") || d.dept || "", href: href });
    }
    if (can("att.worktypes", "read")){
      (await get("att", "worktypes")).forEach(function(x){
        var d = x.data || {}; if ((d.list || "worktype") !== "worktype" || d.prior) return;
        var label = wtTypes(d).map(function(t){ return CHG_LABEL[t] || t; }).join("·") || "근무형태";
        if (d.start && d.start === d.end){ push(x, d.start, "1일", "one", label, "#/c/att/worktypes/list"); return; }
        push(x, d.start, "시작", "start", label, "#/c/att/worktypes/list"); push(x, d.end, "종료", "end", label, "#/c/att/worktypes/list");
      });
    }
    if (can("absence.status", "read")){
      (await get("absence", "status")).forEach(function(x){
        var d = x.data || {}, t = d.type || "휴직", href = "#/c/absence/status/list"; if (d.prior) return;
        if (/휴가/.test(t)){ push(x, d.start, "시작", "start", t, href); push(x, d.end, "종료", "end", t, href); }
        else { push(x, d.start, "휴직", "start", t, href); }
        var back = d.return_date || (d.end ? addDay(d.end, 1) : ""); if (back && !d.ended) push(x, back, "복직", "back", t + " 종료", href);
      });
    }
    if (can("leave.status", "read")){
      (await get("leave", "status")).forEach(function(x){
        var d = x.data || {}, t = d.type || "휴가", href = "#/c/leave/status/list"; if (d.prior) return;
        if (!d.start || (!d.end || d.end === d.start) && /보건휴가|태아검진|예비군|공가|무급휴가|가족돌봄휴가|난임치료휴가|수유시간/.test(t)) return;   // 하루짜리 수시 휴가는 알림에서 제외
        if (d.start === d.end || !d.end){ push(x, d.start, "1일", "one", t, href); return; }
        push(x, d.start, "시작", "start", t, href); push(x, d.end, "종료", "end", t, href);
        if (t === "출산전후휴가" && d.return_date && d.return_date !== addDay(d.end, 1)) push(x, d.return_date, "복직", "back", t + " 후 복직", href);
      });
    }
    out.sort(function(a, b){ return a.date < b.date ? -1 : a.date > b.date ? 1 : a.name.localeCompare(b.name); });
    CHG = out; return out;
  }
  function monthChg(y, m){
    if (!CHG) return [];
    var from = ymd(new Date(y, m, 1)), to = ymd(new Date(y, m + 1, 0));
    return CHG.filter(function(e){ return e.date >= from && e.date <= to; });
  }
  function renderChg(){
    var host = $("#chgCard"); if (!host) return;
    var list = monthChg(calY, calM); if (calSel) list = list.filter(function(e){ return e.date === calSel; });
    var h = '<div class="sec-h"><h2>🔔 ' + (calSel ? md(calSel) + " 근무형태 변경" : (calM + 1) + "월 근무형태 변경 알림") + '</h2><div class="tools">' +
      (calSel ? '<button class="btn sm" id="chAll">이달 전체 보기</button>' : '<span class="hint" style="font-size:12px">' + (CHG ? list.length + "건" : "불러오는 중…") + '</span>') +
      '<a class="btn sm primary" href="#/overview/' + ymd(new Date(calY, calM, 1)).slice(0, 7) + '" title="휴가 · 휴직 · 근무형태 기록을 한 시트에서 보고 엑셀로 내려받기">현황 종합 확인</a></div></div>' +
      '<div class="hint" style="font-size:11.5px;margin:-4px 0 8px">근무형태 현황 · 휴직 · 휴가 기록의 시작·종료일을 모았습니다. 캘린더에 붉은색으로 표시됩니다.</div><ul class="todo chg">';
    if (CHG && !list.length) h += '<li style="border:0;color:var(--ink-300)">' + (calSel ? "이 날의 근무형태 변경이 없습니다." : "이달의 근무형태 변경이 없습니다.") + '</li>';
    var tdy = todayStr(), tdyMark = !calSel && CHG && tdy.slice(0, 7) === ymd(new Date(calY, calM, 1)).slice(0, 7) && !list.some(function(e){ return e.date === tdy; });
    list.forEach(function(e, i){
      if (tdyMark && e.date > tdy){ h += '<li class="today"><span class="dt">' + md(tdy) + '</span><span class="tt" style="cursor:default"><span class="ck today">오늘</span>오늘은 근무형태 변경이 없습니다.</span></li>'; tdyMark = false; }
      h += '<li' + (e.date === tdy ? ' class="today"' : '') + '><span class="dt">' + md(e.date) + '</span><span class="tt" data-href="' + esc(e.href) + '"><span class="ck ' + e.cls + '">' + esc(e.kind) + '</span><b>' + esc(e.name) + '</b> ' + esc(e.label) +
        (e.org ? '<small>' + esc(e.org) + '</small>' : '') + '</span></li>';
    });
    if (tdyMark) h += '<li class="today"><span class="dt">' + md(tdy) + '</span><span class="tt" style="cursor:default"><span class="ck today">오늘</span>오늘은 근무형태 변경이 없습니다.</span></li>';
    host.innerHTML = h + '</ul>';
    var tEl = $("li.today", host); if (tEl && tEl.parentNode.scrollHeight > tEl.parentNode.clientHeight) tEl.parentNode.scrollTop = Math.max(0, tEl.offsetTop - tEl.parentNode.offsetTop - 40);
    if ($("#chAll")) $("#chAll").onclick = function(){ calSel = null; calRefresh(); };
    $all("[data-href]", host).forEach(function(t){ t.onclick = function(){ location.hash = t.dataset.href; }; });
  }
  function calRefresh(){ renderCal(); renderTodo(); renderChg(); }
  function catCard(c){
    var ready = !!c.link || S.pages.some(function(p){ return p.cat === c.id; }) || c.menus.some(function(m){ return m[0] !== "manual" && m[0] !== "main"; });
    return '<a class="catc' + (ready ? "" : " soon") + '" href="' + (c.link ? c.link : "#/c/" + c.id) + '"' + (c.link ? ' target="_blank" rel="noopener"' : '') + '>' +
      (c.link ? '<span class="ext">대시보드 ↗</span>' : (ready ? '' : '<span class="ext">준비 중</span>')) +
      '<div class="ic">' + c.ic + '</div><h3>' + esc(c.name) + '</h3><p>' + esc(c.desc) + '</p>' +
      '<div class="its">' + c.items.map(function(i){ return '<span>' + esc(i) + '</span>'; }).join("") + '</div></a>';
  }

  /* ---------- 업무분장표 ---------- */
  function orgGroups(){
    var order = [], map = {};
    S.org.forEach(function(r){ if (!map[r.grp]){ map[r.grp] = []; order.push(r.grp); } map[r.grp].push(r); });
    return order.map(function(g){ return { grp: g, rows: map[g] }; });
  }
  function staffOptions(sel, withSpecial){
    var names = S.staff.map(function(s){ return s.name; });
    if (sel && names.indexOf(sel) < 0 && sel !== SPECIAL_SUB) names.push(sel);
    return '<option value="">-</option>' + names.map(function(n){ return '<option' + (n === sel ? " selected" : "") + '>' + esc(n) + '</option>'; }).join("") +
      (withSpecial ? '<option' + (sel === SPECIAL_SUB ? " selected" : "") + '>' + SPECIAL_SUB + '</option>' : '');
  }
  // home card (FAQ 카드와 같은 크기): 대분류 탭 + 업무명 목록, 업무명을 누르면 세부 내용 팝업
  var orgTab = "전체";
  function orgWho(rows){ var who = {}; rows.forEach(function(r){ UNITS.forEach(function(u){ var v = (r.units || {})[u[0]]; if (v) who[v] = 1; }); }); return Object.keys(who); }
  function renderOrg(){
    var host = $("#orgSec"); if (!host) return;
    var ed = can("home.org", "edit"), groups = orgGroups();
    if (orgTab !== "전체" && !groups.some(function(g){ return g.grp === orgTab; })) orgTab = "전체";
    host.innerHTML = '<div class="sec-h"><h2>🗂️ 노무관리파트 업무분장표</h2><div class="tools"><input type="search" id="orgQ" placeholder="업무·담당자 검색" value="' + esc(orgQuery) + '" style="width:150px">' +
      (ed ? '<button class="btn sm primary" id="orgAdd">+ 업무</button>' : '') + '</div></div>' +
      '<div class="faq-tabs"><button data-ot="전체" class="' + (orgTab === "전체" ? "on" : "") + '">전체 <span class="n">' + S.org.length + '</span></button>' +
      groups.map(function(g){ return '<button data-ot="' + esc(g.grp) + '" class="' + (g.grp === orgTab ? "on" : "") + '">' + esc(g.grp) + ' <span class="n">' + g.rows.length + '</span></button>'; }).join("") + '</div>' +
      '<div class="hint" style="font-size:11.5px;margin:-2px 0 6px">업무명을 누르면 사업부별 담당자와 세부 내용이 팝업으로 열립니다.</div>' +
      '<ul class="org-list" id="orgList"></ul>' +
      '<div class="legend" style="margin-top:8px;justify-content:flex-end">' + S.staff.map(function(s){ return chip(s.name); }).join("") + '</div>';
    // only the list is redrawn while typing, so the search box keeps focus (한글 입력 유지)
    function drawList(){
      var q = orgQuery.trim(), h = "";
      groups.forEach(function(g){
        if (orgTab !== "전체" && g.grp !== orgTab) return;
        var rows = g.rows.filter(function(r){ return !q || [r.grp, r.title, r.note].concat(UNITS.map(function(u){ return (r.units || {})[u[0]]; })).join(" ").indexOf(q) >= 0; });
        if (!rows.length) return;
        if (orgTab === "전체") h += '<li class="og-h">' + esc(g.grp) + '</li>';
        rows.forEach(function(r){
          h += '<li><button data-open="' + r.id + '"><span class="tx">' + esc(r.title) + (r.detail_html ? ' <span class="has">세부</span>' : '') + '</span><span class="who">' + orgWho([r]).map(chip).join("") + '</span></button></li>';
        });
      });
      var box = $("#orgList");
      box.innerHTML = h || '<li class="hint" style="font-size:13px;padding:8px">' + (S.org.length ? "검색 결과가 없습니다." : "등록된 업무분장이 없습니다.") + '</li>';
      $all("[data-open]", box).forEach(function(b){ b.onclick = function(){ openOrg(+b.dataset.open); }; });
    }
    drawList();
    $all("[data-ot]", host).forEach(function(b){ b.onclick = function(){ orgTab = b.dataset.ot; renderOrg(); }; });
    $("#orgQ").addEventListener("input", function(e){ orgQuery = e.target.value; drawList(); });
    if ($("#orgAdd")) $("#orgAdd").onclick = function(){ openOrgEdit(null); };
  }
  function closePicker(){ var p = document.getElementById("pickPop"); if (p) p.remove(); document.removeEventListener("mousedown", pickOutside, true); }
  function pickOutside(e){ var p = document.getElementById("pickPop"); if (p && !p.contains(e.target)) closePicker(); }
  function openPicker(btn, id, unit, after){
    closePicker();
    var r = S.org.filter(function(x){ return x.id === id; })[0]; if (!r) return;
    var cur = (r.units || {})[unit] || "", label = UNITS.filter(function(u){ return u[0] === unit; })[0][1];
    var pop = document.createElement("div"); pop.id = "pickPop"; pop.className = "pick-pop";
    pop.innerHTML = '<div class="pp-h">' + esc(label) + ' · ' + esc(r.title) + '</div>' +
      S.staff.map(function(s){ return '<button data-n="' + esc(s.name) + '" class="' + (s.name === cur ? "on" : "") + '">' + chip(s.name) + (s.name === cur ? ' <span class="hint">현재</span>' : '') + '</button>'; }).join("") +
      '<button data-n="">' + '<span class="chip empty">비우기</span></button>' +
      '<label class="pp-all"><input type="checkbox" id="ppAll"> 이 업무의 모든 사업부에 적용</label>';
    document.body.appendChild(pop);
    var rc = btn.getBoundingClientRect(), w = pop.offsetWidth, hgt = pop.offsetHeight;
    var left = Math.min(window.innerWidth - w - 8, Math.max(8, rc.left + rc.width / 2 - w / 2));
    var top = rc.bottom + 6 + hgt > window.innerHeight ? rc.top - hgt - 6 : rc.bottom + 6;
    pop.style.left = (left + window.scrollX) + "px"; pop.style.top = (top + window.scrollY) + "px";
    setTimeout(function(){ document.addEventListener("mousedown", pickOutside, true); }, 0);
    $all("button[data-n]", pop).forEach(function(b){
      b.onclick = async function(){
        var v = b.dataset.n, all = $("#ppAll", pop).checked, units = Object.assign({}, r.units || {});
        if (all) UNITS.forEach(function(u){ if (v) units[u[0]] = v; else delete units[u[0]]; });
        else { if (v) units[unit] = v; else delete units[unit]; }
        closePicker();
        var upd = { units: units, updated_by: me.email, updated_at: new Date().toISOString() };
        var x = await sb.from("portal_org").update(upd).eq("id", id).select("id");
        if (x.error || !x.data || !x.data.length){ alert("저장하지 못했습니다: " + errMsg(x)); return; }
        Object.assign(r, upd); logp("org", "assign", r.title + " " + (all ? "전체" : label) + "=" + (v || "-"));
        toast((all ? "모든 사업부" : label) + " 담당자를 " + (v || "비움") + "(으)로 저장했습니다."); renderOrg(); if (after) after();
      };
    });
  }
  function openOrg(id){
    var r = S.org.filter(function(x){ return x.id === id; })[0]; if (!r) return;
    var u = r.units || {}, ed = can("home.org", "edit");
    var m = showModal('<div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start"><div><div class="hint" style="font-size:12px">' + esc(r.grp) + '</div><h3 style="font-size:18px">' + esc(r.title) + '</h3></div>' +
      '<button class="btn sm ghost" id="mx">닫기 ✕</button></div>' +
      '<div class="tbl-w" style="border:1px solid var(--line);border-radius:10px;overflow-x:auto;margin:12px 0"><table class="org" style="min-width:640px"><thead><tr>' + UNITS.map(function(x){ return '<th>' + x[1] + '</th>'; }).join("") + '</tr></thead><tbody><tr>' +
      UNITS.map(function(x){ var c = u[x[0]] ? chip(u[x[0]]) : '<span class="chip empty">-</span>'; return '<td>' + (ed ? '<button class="pick" data-mpick="' + x[0] + '" title="' + esc(x[1]) + ' 담당자 바꾸기">' + c + '</button>' : c) + '</td>'; }).join("") + '</tr></tbody></table></div>' +
      (ed ? '<div class="hint" style="font-size:11.5px;margin:-6px 0 12px">사업부 칸의 담당자를 누르면 바로 바꿀 수 있습니다.</div>' : '') +
      (r.note ? '<div class="banner info" style="margin:0 0 12px">비고: ' + esc(r.note) + '</div>' : '') +
      '<div class="doc" id="odBody">' + (r.detail_html ? cleanHtml(r.detail_html) : '<p class="hint">아직 세부 내용이 없습니다.' + (ed ? ' "세부 내용 수정"을 눌러 작성하세요.' : '') + '</p>') + '</div>' +
      '<div class="modal-actions" style="margin-top:16px">' + (r.updated_by ? '<span class="hint" style="font-size:11.5px;margin-right:auto">최종 수정 ' + esc(r.updated_by) + ' · ' + esc(String(r.updated_at || "").slice(0, 10)) + '</span>' : '') +
      (ed ? '<button class="btn" id="oInfo">담당·항목 수정</button><button class="btn primary" id="oEdit">세부 내용 수정</button>' : '') + '</div>', "wide");
    $("#mx", m).onclick = closeModal;
    $all("[data-mpick]", m).forEach(function(b){ b.onclick = function(e){ e.stopPropagation(); openPicker(b, r.id, b.dataset.mpick, function(){ openOrg(r.id); }); }; });
    $all("#odBody a", m).forEach(function(a){ if (/^https?:/.test(a.getAttribute("href") || "")){ a.target = "_blank"; a.rel = "noopener"; } });
    if (ed){
      $("#oInfo", m).onclick = function(){ openOrgEdit(r); };
      $("#oEdit", m).onclick = function(){ openOrgDetailEdit(r); };
    }
  }
  function openOrgDetailEdit(r){
    var m = showModal('<h3>' + esc(r.title) + ' · 세부 내용 수정</h3><p class="hint">화면에 보이는 그대로 수정합니다. 글자를 선택한 뒤 위 도구를 누르세요.</p>' + editorBar() +
      '<div class="doc"><div id="edBody" contenteditable="true" style="min-height:260px">' + (r.detail_html ? cleanHtml(r.detail_html) : '<h3>업무 개요</h3><p><br></p><h3>처리 절차</h3><ol><li><br></li></ol><h3>참고</h3><p><br></p>') + '</div></div>' +
      '<textarea id="edHtml" class="ed-html" style="display:none"></textarea>' +
      '<div class="modal-actions" style="margin-top:14px"><button class="btn ghost" id="eNo">취소</button><button class="btn primary" id="eOk">저장</button></div>', "wide");
    var root = document.getElementById("modalRoot");
    var st = wireEditor(m, function(){ root.dataset.dirty = "1"; });
    $("#eNo", m).onclick = function(){ if (st.dirty && !confirm("저장하지 않고 닫을까요?")) return; closeModal(); openOrg(r.id); };
    $("#eOk", m).onclick = async function(){
      var upd = { detail_html: st.getHtml(), updated_by: me.email, updated_at: new Date().toISOString() };
      var x = await sb.from("portal_org").update(upd).eq("id", r.id).select("id");
      if (x.error || !x.data || !x.data.length){ alert("저장하지 못했습니다: " + errMsg(x)); return; }
      var odB = r.detail_html; Object.assign(r, upd); logChange("org", "detail", r.title, { detail_html: odB }, { detail_html: upd.detail_html }, { keysFromAfter: true }); closeModal(); toast("세부 내용을 저장했습니다."); renderOrg(); openOrg(r.id);
    };
  }
  function openOrgEdit(r){
    var isNew = !r; r = r || { grp: "", title: "", main_name: "", sub_name: "", units: {}, note: "" };
    var groups = orgGroups().map(function(g){ return g.grp; });
    var m = showModal('<h3>' + (isNew ? "업무 추가" : "담당·항목 수정") + '</h3><p class="hint">사업부별 담당자는 해당 업무를 사업부마다 나눠 맡는 경우에 지정합니다.</p>' +
      '<form class="f" id="of"><label>대분류<input name="grp" list="grpList" value="' + esc(r.grp) + '" required><datalist id="grpList">' + groups.map(function(g){ return '<option value="' + esc(g) + '">'; }).join("") + '</datalist></label>' +
      '<label>업무(중분류)<input name="title" value="' + esc(r.title) + '" required></label>' +
      '<div class="full"><div class="hint" style="font-size:12.5px;font-weight:600;margin-bottom:6px;display:flex;gap:6px;align-items:center;flex-wrap:wrap">사업부별 담당 <select id="allSel" style="width:auto;margin:0;padding:4px 8px">' + staffOptions("", false).replace('<option value="">-</option>', '<option value="">일괄 지정…</option>') + '</select> <button type="button" class="btn sm" id="allMain">모든 사업부에 적용</button></div><div class="unit-grid">' +
      UNITS.map(function(u){ return '<label>' + u[1] + '<select name="u_' + u[0] + '">' + staffOptions((r.units || {})[u[0]], false) + '</select></label>'; }).join("") + '</div></div>' +
      '<label class="full">비고<input name="note" value="' + esc(r.note || "") + '"></label>' +
      '<div class="form-actions">' + (!isNew && can("home.org", "manage") ? '<button type="button" class="btn danger" id="oDel" style="margin-right:auto">업무 삭제</button>' : '') +
      '<button type="button" class="btn ghost" id="oNo">취소</button><button class="btn primary">저장</button></div></form>', "wide");
    $("#oNo", m).onclick = function(){ closeModal(); if (!isNew) openOrg(r.id); };
    $("#allMain", m).onclick = function(){ var v = $('#allSel', m).value; if (!v) return; UNITS.forEach(function(u){ $('[name=u_' + u[0] + ']', m).value = v; }); };
    if ($("#oDel", m)) $("#oDel", m).onclick = async function(){
      if (!confirm("'" + r.title + "' 업무를 삭제할까요? 되돌릴 수 없습니다.")) return;
      var x = await sb.from("portal_org").delete().eq("id", r.id).select("id");
      if (x.error || !x.data || !x.data.length){ alert("삭제하지 못했습니다: " + errMsg(x)); return; }
      S.org = S.org.filter(function(o){ return o.id !== r.id; }); logp("org", "delete", r.title); closeModal(); renderOrg();
    };
    $("#of", m).addEventListener("submit", async function(e){
      e.preventDefault(); var fd = new FormData(e.target), units = {};
      UNITS.forEach(function(u){ var v = fd.get("u_" + u[0]); if (v) units[u[0]] = v; });
      var rec = { grp: String(fd.get("grp")).trim(), title: String(fd.get("title")).trim(), units: units, note: String(fd.get("note") || "").trim() || null, updated_by: me.email, updated_at: new Date().toISOString() };
      var x;
      if (isNew){
        var same = S.org.filter(function(o){ return o.grp === rec.grp; });
        rec.sort = same.length ? Math.max.apply(null, same.map(function(o){ return o.sort; })) + 1 : (S.org.length ? Math.max.apply(null, S.org.map(function(o){ return o.sort; })) + 10 : 10);
        x = await sb.from("portal_org").insert(rec).select("*");
      } else { var orgB = Object.assign({}, r); x = await sb.from("portal_org").update(rec).eq("id", r.id).select("*"); }
      if (x.error || !x.data || !x.data.length){ alert("저장하지 못했습니다: " + errMsg(x)); return; }
      if (isNew){ S.org.push(x.data[0]); S.org.sort(function(a, b){ return a.sort - b.sort; }); } else Object.assign(r, x.data[0]);
      logChange("org", isNew ? "add" : "edit", rec.title, isNew ? {} : orgB, rec, { keysFromAfter: true }); closeModal(); toast("저장했습니다."); renderOrg(); if (!isNew) openOrg(r.id);
    });
  }

  /* ---------- 캘린더 / 이달의 할 일 ---------- */
  var REPEAT_LABEL = { once: "한 번", weekly: "매주", monthly: "매월", quarterly: "분기마다", yearly: "매년" };
  // occurrences (yyyy-mm-dd) of an event inside [from, to]
  function occurrences(ev, from, to){
    var out = [], st = parseD(ev.start_date), until = ev.repeat_until ? parseD(ev.repeat_until) : null;
    if (!st) return out;
    var rep = ev.repeat || "once";
    function ok(d){ return d >= from && d <= to && d >= st && (!until || d <= until); }
    if (rep === "once"){
      var en = ev.end_date ? parseD(ev.end_date) : st;
      for (var d = new Date(st); d <= en; d.setDate(d.getDate() + 1)){ if (d >= from && d <= to) out.push(ymd(d)); }
      return out;
    }
    if (rep === "weekly"){
      var d1 = new Date(from); while (d1.getDay() !== st.getDay()) d1.setDate(d1.getDate() + 1);
      for (; d1 <= to; d1.setDate(d1.getDate() + 7)) if (ok(d1)) out.push(ymd(d1));
      return out;
    }
    var stepM = rep === "monthly" ? 1 : rep === "quarterly" ? 3 : 12;
    for (var y = from.getFullYear(); y <= to.getFullYear(); y++){
      for (var mo = 0; mo < 12; mo++){
        var diff = (y - st.getFullYear()) * 12 + (mo - st.getMonth());
        if (diff < 0 || diff % stepM) continue;
        var last = new Date(y, mo + 1, 0).getDate();
        var dd = new Date(y, mo, Math.min(st.getDate(), last));
        if (ok(dd)) out.push(ymd(dd));
      }
    }
    return out;
  }
  function monthOcc(y, m){
    var from = new Date(y, m, 1), to = new Date(y, m + 1, 0), list = [];
    S.events.forEach(function(ev){ occurrences(ev, from, to).forEach(function(d){ list.push({ ev: ev, date: d, done: !!(ev.done_keys || {})[d] }); }); });
    list.sort(function(a, b){ return a.date < b.date ? -1 : a.date > b.date ? 1 : a.ev.title.localeCompare(b.ev.title); });
    return list;
  }
  function renderCal(){
    var host = $("#calCard"); if (!host) return;
    var occ = monthOcc(calY, calM), byDay = {};
    occ.forEach(function(o){ (byDay[o.date] = byDay[o.date] || []).push(o); });
    var byChg = {}; monthChg(calY, calM).forEach(function(e){ (byChg[e.date] = byChg[e.date] || []).push(e); });
    var first = new Date(calY, calM, 1), start = new Date(first); start.setDate(1 - first.getDay());
    var today = todayStr(), cells = "";
    for (var i = 0; i < 42; i++){
      var d = new Date(start); d.setDate(start.getDate() + i);
      if (i >= 35 && d.getMonth() !== calM) break;
      var k = ymd(d), list = byDay[k] || [];
      var nonWeekly = list.filter(function(o){ return o.ev.repeat !== "weekly"; }), ch = byChg[k] || [];
      var chTitle = function(e){ return e.name + " " + e.label + " " + e.kind; };
      cells += '<div class="d' + (d.getMonth() !== calM ? " out" : "") + (k === today ? " today" : "") + (k === calSel ? " sel" : "") + (d.getDay() === 0 ? " sun" : d.getDay() === 6 ? " sat" : "") + '" data-d="' + k + '" title="' + esc(list.map(function(o){ return o.ev.title; }).concat(ch.map(function(e){ return "[근무형태] " + chTitle(e); })).join("\n")) + '">' +
        '<span class="dn">' + d.getDate() + '</span>' +
        (nonWeekly[0] ? '<span class="ev1">' + esc(nonWeekly[0].ev.title) + '</span>' : '') +
        (ch[0] && d.getMonth() === calM ? '<span class="ev1 wc">' + esc(ch[0].name + " " + ch[0].kind) + (ch.length > 1 ? " 외 " + (ch.length - 1) : "") + '</span>' : '') +
        '<span class="dots">' + list.slice(nonWeekly[0] ? 1 : 0, 6).map(function(o){ return '<i class="' + (o.done ? "done" : "") + '"></i>'; }).join("") + '</span></div>';
    }
    host.innerHTML = '<div class="sec-h"><h2>📅 연간 계획</h2><div class="tools cal-nav"><button class="btn sm ghost" id="cPrev" aria-label="이전 달">‹</button><b>' + calY + '년 ' + (calM + 1) + '월</b><button class="btn sm ghost" id="cNext" aria-label="다음 달">›</button>' +
      '<button class="btn sm" id="cToday">오늘</button>' + (can("home.calendar", "write") ? '<button class="btn sm primary" id="cAdd">+ 일정</button>' : '') + '</div></div>' +
      '<div class="cal">' + DOW.map(function(w, i){ return '<div class="dw' + (i === 0 ? " sun" : i === 6 ? " sat" : "") + '">' + w + '</div>'; }).join("") + cells + '</div>' +
      '<div class="cal-lg"><span><i class="b"></i>할 일</span>' + ($("#chgCard") ? '<span><i class="r"></i>근무형태 변경</span>' : '') + '</div>';
    $("#cPrev").onclick = function(){ calM--; if (calM < 0){ calM = 11; calY--; } calSel = null; calRefresh(); };
    $("#cNext").onclick = function(){ calM++; if (calM > 11){ calM = 0; calY++; } calSel = null; calRefresh(); };
    $("#cToday").onclick = function(){ var n = new Date(); calY = n.getFullYear(); calM = n.getMonth(); calSel = null; calRefresh(); };
    if ($("#cAdd")) $("#cAdd").onclick = function(){ openEvent(null, calSel || ymd(new Date(calY, calM, Math.min(new Date().getDate(), 28)))); };
    $all(".cal .d", host).forEach(function(c){ c.onclick = function(){ calSel = calSel === c.dataset.d ? null : c.dataset.d; calRefresh(); }; });
  }
  function renderTodo(){
    var host = $("#todoCard"); if (!host) return;
    var occ = monthOcc(calY, calM), today = todayStr(), w = can("home.calendar", "write");
    if (calSel) occ = occ.filter(function(o){ return o.date === calSel; });
    var weekly = [], seenW = {}, items = [];
    occ.forEach(function(o){ if (o.ev.repeat === "weekly"){ if (!seenW[o.ev.id]){ seenW[o.ev.id] = 1; weekly.push(o); } } else items.push(o); });
    var doneN = items.filter(function(o){ return o.done; }).length;
    var h = '<div class="sec-h"><h2>✅ ' + (calSel ? md(calSel) + " 할 일" : "이달의 할 일") + '</h2><div class="tools">' +
      (calSel ? '<button class="btn sm" id="tAll">이달 전체 보기</button>' : '<span class="hint" style="font-size:12px">' + doneN + ' / ' + items.length + ' 완료</span>') + '</div></div><ul class="todo">';
    if (!items.length && !weekly.length) h += '<li style="border:0;color:var(--ink-300)">' + (calSel ? "이 날의 일정이 없습니다." : "이달에 등록된 일정이 없습니다.") + '</li>';
    items.forEach(function(o){
      var late = !o.done && o.date < today;
      h += '<li class="' + (o.done ? "done" : "") + (late ? " late" : "") + '"><input type="checkbox" data-ev="' + o.ev.id + '" data-d="' + o.date + '"' + (o.done ? " checked" : "") + (w ? "" : " disabled") + ' aria-label="완료">' +
        '<span class="dt">' + md(o.date) + '</span><span class="tt" data-open-ev="' + o.ev.id + '">' + esc(o.ev.title) +
        '<small>' + [o.ev.category, o.ev.owner_name, o.ev.repeat !== "once" ? REPEAT_LABEL[o.ev.repeat] : ""].filter(Boolean).map(esc).join(" · ") + (late ? ' · <b style="color:var(--danger-700)">기한 지남</b>' : '') + '</small></span></li>';
    });
    if (weekly.length){
      h += '<li class="grp-l">매주 반복</li>';
      weekly.forEach(function(o){ h += '<li><span class="dt">매주 ' + DOW[parseD(o.ev.start_date).getDay()] + '</span><span class="tt" data-open-ev="' + o.ev.id + '">' + esc(o.ev.title) + '<small>' + [o.ev.category, o.ev.owner_name].filter(Boolean).map(esc).join(" · ") + '</small></span></li>'; });
    }
    host.innerHTML = h + '</ul>';
    if ($("#tAll")) $("#tAll").onclick = function(){ calSel = null; calRefresh(); };
    $all("[data-open-ev]", host).forEach(function(t){ t.onclick = function(){ var ev = S.events.filter(function(e){ return e.id === t.dataset.openEv; })[0]; if (ev) openEvent(ev); }; });
    $all("input[data-ev]", host).forEach(function(cb){
      cb.onchange = async function(){
        var ev = S.events.filter(function(e){ return e.id === cb.dataset.ev; })[0], dk = Object.assign({}, ev.done_keys || {});
        if (cb.checked) dk[cb.dataset.d] = me.name; else delete dk[cb.dataset.d];
        var x = await sb.from("portal_events").update({ done_keys: dk }).eq("id", ev.id).select("id");
        if (x.error || !x.data || !x.data.length){ alert("저장하지 못했습니다: " + errMsg(x)); cb.checked = !cb.checked; return; }
        ev.done_keys = dk; calRefresh();
      };
    });
  }
  function openEvent(ev, dateStr){
    var isNew = !ev, w = can("home.calendar", "write");
    ev = ev || { title: "", start_date: dateStr, end_date: "", repeat: "once", repeat_until: "", category: "", owner_name: "", note: "" };
    if (!w){
      showModal('<h3>' + esc(ev.title) + '</h3><p class="hint">' + esc(md(ev.start_date)) + (ev.end_date && ev.end_date !== ev.start_date ? " ~ " + esc(md(ev.end_date)) : "") + ' · ' + REPEAT_LABEL[ev.repeat || "once"] + '</p>' +
        (ev.category ? '<p>분류: ' + esc(ev.category) + '</p>' : '') + (ev.owner_name ? '<p>담당: ' + chip(ev.owner_name) + '</p>' : '') +
        (ev.note ? '<p class="wraptext">' + esc(ev.note) + '</p>' : '') + '<div class="modal-actions"><button class="btn" onclick="document.getElementById(\'modalRoot\').remove()">닫기</button></div>', "mid");
      return;
    }
    var cats = CATS.map(function(c){ return c.name; }).concat(["공통"]);
    var m = showModal('<h3>' + (isNew ? "일정 추가" : "일정 수정") + '</h3><p class="hint">반복 일정은 매월·분기·매년 같은 날짜에 자동으로 표시되고 "이달의 할 일"에 올라옵니다.</p>' +
      '<form class="f" id="ef"><label class="full">일정명<input name="title" value="' + esc(ev.title) + '" required></label>' +
      '<label>시작일<input type="date" name="start_date" value="' + esc(ev.start_date || "") + '" required></label>' +
      '<label>종료일 (기간 일정)<input type="date" name="end_date" value="' + esc(ev.end_date || "") + '"></label>' +
      '<label>반복<select name="repeat">' + Object.keys(REPEAT_LABEL).map(function(k){ return '<option value="' + k + '"' + (ev.repeat === k ? " selected" : "") + '>' + REPEAT_LABEL[k] + '</option>'; }).join("") + '</select></label>' +
      '<label>반복 종료일<input type="date" name="repeat_until" value="' + esc(ev.repeat_until || "") + '"></label>' +
      '<label>분류<select name="category"><option value="">-</option>' + cats.map(function(c){ return '<option' + (ev.category === c ? " selected" : "") + '>' + esc(c) + '</option>'; }).join("") + '</select></label>' +
      '<label>담당<select name="owner_name">' + staffOptions(ev.owner_name, false) + '</select></label>' +
      '<label class="full">메모<textarea name="note">' + esc(ev.note || "") + '</textarea></label>' +
      '<div class="form-actions">' + (!isNew ? '<button type="button" class="btn danger" id="eDel" style="margin-right:auto">삭제</button>' : '') + '<button type="button" class="btn ghost" id="eNo">취소</button><button class="btn primary">저장</button></div></form>', "mid");
    $("#eNo", m).onclick = closeModal;
    if ($("#eDel", m)) $("#eDel", m).onclick = async function(){
      if (!confirm("'" + ev.title + "' 일정을 삭제할까요?" + (ev.repeat !== "once" ? " 반복되는 모든 일정이 함께 삭제됩니다." : ""))) return;
      var x = await sb.from("portal_events").delete().eq("id", ev.id).select("id");
      if (x.error || !x.data || !x.data.length){ alert("삭제하지 못했습니다: " + errMsg(x)); return; }
      S.events = S.events.filter(function(e){ return e.id !== ev.id; }); logp("calendar", "delete", ev.title); closeModal(); calRefresh();
    };
    $("#ef", m).addEventListener("submit", async function(e){
      e.preventDefault(); var fd = new FormData(e.target);
      var rec = { title: String(fd.get("title")).trim(), start_date: fd.get("start_date"), end_date: fd.get("end_date") || null, repeat: fd.get("repeat"), repeat_until: fd.get("repeat_until") || null, category: fd.get("category") || null, owner_name: fd.get("owner_name") || null, note: String(fd.get("note") || "").trim() || null };
      if (rec.end_date && rec.end_date < rec.start_date){ alert("종료일이 시작일보다 빠릅니다."); return; }
      var evB = isNew ? {} : Object.assign({}, ev), x = isNew ? await sb.from("portal_events").insert(rec).select("*") : await sb.from("portal_events").update(rec).eq("id", ev.id).select("*");
      if (x.error || !x.data || !x.data.length){ alert("저장하지 못했습니다: " + errMsg(x)); return; }
      if (isNew) S.events.push(x.data[0]); else Object.assign(ev, x.data[0]);
      logChange("calendar", isNew ? "add" : "edit", rec.title, evB, rec, { keysFromAfter: true }); closeModal(); toast("일정을 저장했습니다."); calRefresh();
    });
  }

  /* ---------- FAQ ---------- */
  var faqQ = "", faqKind = "", faqPeriod = "12m", faqType = "", faqStatus = "", faqAns = "", faqSrc = "", homeFaqCat = "근태";
  var FAQ_SRC = ["반복 문의", "특수 문의"];
  var HOME_FAQ_CATS = ["근태", "시간외근로", "휴가", "휴직", "복리후생", "기타"];
  function srcOf(f){ return f.source === "특수 문의" ? "특수 문의" : "반복 문의"; }
  function srcBadge(f){ var s = srcOf(f); return '<span class="badge ' + (s === "반복 문의" ? "src-rep" : "src-sp") + '">' + s + '</span>'; }
  // 같은 질문(공백·문장부호·끝말 정리 후 같은 문장)을 묶어 문의 건수를 셉니다.
  function qKey(q){ return String(q || "").toLowerCase().replace(/\(예\)/g, "").replace(/[\s\-_.,·?!~()\[\]"'“”‘’/]+/g, "").replace(/(문의|여부|방법|관련|요청|가능|확인)+$/g, ""); }
  function faqGroups(list){
    var g = {};
    list.forEach(function(f){ var k = qKey(f.question) || f.id; var x = g[k] = g[k] || { key: k, items: [], latest: null }; x.items.push(f); if (!x.latest || faqDate(f) > faqDate(x.latest)) x.latest = f; });
    return Object.keys(g).map(function(k){ return g[k]; }).sort(function(a, b){
      return b.items.length - a.items.length || (srcOf(b.latest) === "반복 문의") - (srcOf(a.latest) === "반복 문의") || (faqDate(b.latest) > faqDate(a.latest) ? 1 : faqDate(b.latest) < faqDate(a.latest) ? -1 : 0); });
  }
  var FAQ_TYPES = ["근로시간", "재택근무", "출퇴근체크", "휴게시간", "단축근무", "외근", "출장", "교육", "입사", "퇴사", "파견직",
    "시간외근로", "초과(연장)근무", "휴(무)일근무", "야간근무", "보상휴가", "택시비지원",
    "연차(휴가)", "연차촉진", "리프레쉬휴가", "무급휴가", "병가", "공가", "난임휴가",
    "육아휴직", "출산휴가", "휴직", "경조사", "건강검진", "증명서", "문서작성", "WORKS", "MIS", "보상운영", "HRBP팀이관", "기타"];
  var TYPE_CAT = { "근로시간": "근태", "재택근무": "근태", "출퇴근체크": "근태", "휴게시간": "근태", "단축근무": "근태", "외근": "근태", "출장": "근태", "교육": "근태", "입사": "근태", "퇴사": "근태", "파견직": "근태",
    "시간외근로": "시간외근로", "초과(연장)근무": "시간외근로", "휴(무)일근무": "시간외근로", "야간근무": "시간외근로", "보상휴가": "시간외근로", "택시비지원": "시간외근로",
    "연차(휴가)": "휴가", "연차촉진": "휴가", "리프레쉬휴가": "휴가", "무급휴가": "휴가", "병가": "휴가", "공가": "휴가", "난임휴가": "휴가",
    "육아휴직": "휴직", "출산휴가": "휴직", "휴직": "휴직", "경조사": "복리후생", "건강검진": "복리후생" };
  var FAQ_STATUS = ["진행 중", "완료", "타부서 이관"];
  function catFromTypes(types){
    var l = String(types || "").split(",").map(function(s){ return s.trim(); }).filter(Boolean);
    for (var i = 0; i < l.length; i++) if (TYPE_CAT[l[i]]) return TYPE_CAT[l[i]];
    return l.length ? "기타" : "";
  }
  function faqDate(f){ return String(f.asked_on || "").slice(0, 10); }
  function asker(f){ var n = [f.asker_name, f.asker_dept, f.asker_title].filter(Boolean); return n.length ? esc(f.asker_name || "") + (f.asker_dept ? ' <span class="hint">' + esc(f.asker_dept) + '</span>' : '') + (f.asker_title ? ' <span class="badge neutral" style="font-size:10.5px">' + esc(f.asker_title) + '</span>' : '') : '<span class="hint">-</span>'; }
  function statusBadge(s){ s = s || "완료"; return '<span class="badge ' + (s === "완료" ? "good" : s === "진행 중" ? "warn" : "info") + '">' + esc(s) + '</span>'; }
  function sortFaq(l){ return l.slice().sort(function(a, b){ var x = faqDate(a), y = faqDate(b); return x < y ? 1 : x > y ? -1 : (b.sort || 0) - (a.sort || 0); }); }

  // home card: category tabs (근태·시간외근로·휴가·휴직·복리후생·기타), top 10 most-asked questions each
  function renderFaq(){
    var host = $("#faqCard"); if (!host) return;
    var w = can("home.faq", "write");
    function topHtml(){
      var q = faqQ.trim();
      var inCat = S.faq.filter(function(f){ return (f.category || "기타") === homeFaqCat && (!q || [f.question, f.answer, f.qtype].join(" ").indexOf(q) >= 0); });
      var groups = faqGroups(inCat).slice(0, 10);
      return '<ol class="faq-links top">' + (groups.length ? groups.map(function(g, i){
        var f = g.latest;
        return '<li><a href="#/faq/' + encodeURIComponent(f.id) + '"><span class="rk">' + (i + 1) + '</span><span class="tx">' + esc(f.question) + '</span>' + (g.items.length > 1 ? '<span class="badge info">' + g.items.length + '건</span>' : '') + srcBadge(f) + '</a></li>';
      }).join("") : '<li class="hint" style="font-size:13px;padding:8px">해당하는 FAQ가 없습니다.</li>') + '</ol>';
    }
    host.innerHTML = '<div class="sec-h"><h2><a href="#/faq" class="h-link">💬 FAQ ›</a></h2><div class="tools"><input type="search" id="fq" placeholder="질문 검색" value="' + esc(faqQ) + '" style="width:150px">' + (w ? '<button class="btn sm primary" id="fAdd">+ FAQ</button>' : '') + '</div></div>' +
      '<div class="faq-tabs">' + HOME_FAQ_CATS.map(function(c){ var n = S.faq.filter(function(f){ return (f.category || "기타") === c; }).length; return '<button data-fc="' + esc(c) + '" class="' + (c === homeFaqCat ? "on" : "") + '">' + esc(c) + ' <span class="n">' + n + '</span></button>'; }).join("") + '</div>' +
      '<div class="hint" style="font-size:11.5px;margin:-2px 0 6px">' + esc(homeFaqCat) + ' · 문의 건수 많은 순 상위 10개</div>' +
      '<div id="faqTop">' + topHtml() + '</div>' +
      '<a class="btn sm" href="#/faq" style="margin-top:8px;align-self:flex-end">FAQ 화면에서 전체 보기 · 문의 분석 →</a>';
    $all("[data-fc]", host).forEach(function(b){ b.onclick = function(){ homeFaqCat = b.dataset.fc; renderFaq(); }; });
    $("#fq").addEventListener("input", function(e){ faqQ = e.target.value; $("#faqTop").innerHTML = topHtml(); });
    if ($("#fAdd")) $("#fAdd").onclick = function(){ openFaq(null, renderFaq); };
  }
  function openFaq(f, after){
    // f 없이 부르거나 id 없는 미리 채운 값(예: 챗봇 미답변 질문)을 넘기면 새 FAQ
    var isNew = !f || !f.id; f = isNew ? Object.assign({ question: "", answer: "", kind: "", asked_on: todayStr(), status: "진행 중", answerer: me.name, source: "특수 문의" }, f || {}) : f;
    var types = String(f.qtype || "").split(",").map(function(s){ return s.trim(); }).filter(Boolean);
    var m = showModal('<h3>' + (isNew ? "FAQ 추가" : "FAQ 수정") + '</h3><p class="hint">유형을 고르면 분석용 분류(근태·시간외근로·휴가·휴직·복리후생·기타)가 자동으로 정해집니다. 문의 날짜·분류는 FAQ 문의 분석에 바로 반영됩니다.</p><form class="f" id="ff">' +
      '<label class="full">질문<input name="question" value="' + esc(f.question) + '" required></label>' +
      '<div class="full"><div class="hint" style="font-size:12.5px;font-weight:600;margin-bottom:6px">유형 (여러 개 선택)</div><div class="type-picks">' + FAQ_TYPES.map(function(t){ return '<label><input type="checkbox" name="qt" value="' + esc(t) + '"' + (types.indexOf(t) >= 0 ? " checked" : "") + '>' + esc(t) + '</label>'; }).join("") + '</div></div>' +
      '<label>분류(분석용)<select name="category">' + ["", "근태", "시간외근로", "휴가", "휴직", "복리후생", "기타"].map(function(c){ return '<option' + (c === (f.category || "") ? " selected" : "") + ' value="' + c + '">' + (c || "자동(유형 기준)") + '</option>'; }).join("") + '</select></label>' +
      '<label>문의 구분<select name="source">' + FAQ_SRC.map(function(k){ return '<option' + (srcOf(f) === k ? " selected" : "") + '>' + k + '</option>'; }).join("") + '</select></label>' +
      '<label>반복 문의 세부 구분<select name="kind">' + ["", "단순 반복", "개별 판단", "FAQ 미수록"].map(function(k){ return '<option' + (f.kind === k ? " selected" : "") + '>' + k + '</option>'; }).join("") + '</select></label>' +
      '<label>질문자 이름<input name="asker_name" value="' + esc(f.asker_name || "") + '"></label>' +
      '<label>질문자 소속<input name="asker_dept" value="' + esc(f.asker_dept || "") + '" placeholder="예: CC사업부 광고성과운영팀"></label>' +
      '<label>질문자 직책<select name="asker_title">' + ["", "팀원", "파트장", "팀장", "실장", "본부장", "담당"].map(function(k){ return '<option' + ((f.asker_title || "") === k ? " selected" : "") + '>' + k + '</option>'; }).join("") + '</select></label>' +
      '<label>문의 수단<select name="channel">' + ["", "메신저", "메일", "구두", "HRBP팀"].map(function(k){ return '<option' + ((f.channel || "") === k ? " selected" : "") + '>' + k + '</option>'; }).join("") + '</select></label>' +
      '<label>문의 날짜<input type="date" name="asked_on" value="' + esc(f.asked_on || "") + '"></label>' +
      '<label>완료 날짜<input type="date" name="done_on" value="' + esc(f.done_on || "") + '"></label>' +
      '<label>진행 현황<select name="status">' + FAQ_STATUS.map(function(k){ return '<option' + ((f.status || "완료") === k ? " selected" : "") + '>' + k + '</option>'; }).join("") + '</select></label>' +
      '<label>답변자<select name="answerer">' + staffOptions(f.answerer || "", false) + '</select></label>' +
      '<label class="full" style="flex-direction:row;align-items:center;gap:6px"><input type="checkbox" name="caution" style="width:auto"' + (f.caution ? " checked" : "") + '> 주의 (답변 시 유의가 필요한 문의)</label>' +
      '<label class="full">문의 내용<textarea name="detail" rows="4">' + esc(f.detail || "") + '</textarea></label>' +
      '<label class="full">답변<textarea name="answer" rows="7" style="min-height:150px">' + esc(f.answer || "") + '</textarea></label>' +
      '<div class="full"><div class="hint" style="font-size:12.5px;font-weight:600;margin-bottom:6px">이미지 첨부 <span style="font-weight:400">(캡처 화면 등 · 여러 장 가능 · 장당 10MB 이하 · 이 칸에 붙여넣기(Ctrl+V)도 됩니다)</span></div>' +
      '<div class="img-drop" id="imgDrop" tabindex="0"><div class="img-grid" id="imgGrid"></div><label class="btn sm" style="cursor:pointer">+ 이미지 선택<input type="file" id="imgIn" accept="image/*" multiple hidden></label></div></div>' +
      '<div class="form-actions">' + (!isNew ? '<button type="button" class="btn danger" id="fDel" style="margin-right:auto">삭제</button>' : '') + '<button type="button" class="btn ghost" id="fNo">취소</button><button class="btn primary">저장</button></div></form>', "wide");
    var done = $('[name=done_on]', m), stSel = $('[name=status]', m);
    stSel.addEventListener("change", function(){ if (stSel.value === "완료" && !done.value) done.value = todayStr(); });
    // images: keep = already-stored images still attached, added = new File objects to upload on save
    var keep = (f.images || []).slice(), added = [], removed = [];
    function drawImgs(){
      var g = $("#imgGrid", m);
      g.innerHTML = keep.map(function(im, i){ return '<div class="img-th" data-k="' + i + '"><img alt="' + esc(im.name || "") + '"><button type="button" class="ib" data-rk="' + i + '" title="첨부 빼기">✕</button></div>'; }).join("") +
        added.map(function(a, i){ return '<div class="img-th new"><img src="' + a.url + '" alt="' + esc(a.file.name) + '"><button type="button" class="ib" data-ra="' + i + '" title="첨부 빼기">✕</button></div>'; }).join("") +
        (keep.length || added.length ? "" : '<span class="hint" style="font-size:12px">첨부한 이미지가 없습니다.</span>');
      signedUrls(keep).then(function(urls){ $all(".img-th[data-k] img", g).forEach(function(img, i){ if (urls[i]) img.src = urls[i]; }); });
      $all("[data-rk]", g).forEach(function(b){ b.onclick = function(){ removed.push(keep[+b.dataset.rk]); keep.splice(+b.dataset.rk, 1); drawImgs(); }; });
      $all("[data-ra]", g).forEach(function(b){ b.onclick = function(){ URL.revokeObjectURL(added[+b.dataset.ra].url); added.splice(+b.dataset.ra, 1); drawImgs(); }; });
    }
    function addFiles(list){
      Array.prototype.forEach.call(list, function(file){
        if (!/^image\//.test(file.type)){ alert(file.name + ": 이미지 파일만 첨부할 수 있습니다."); return; }
        if (file.size > 10 * 1024 * 1024){ alert(file.name + ": 10MB를 넘는 이미지는 첨부할 수 없습니다."); return; }
        added.push({ file: file, url: URL.createObjectURL(file) });
      });
      drawImgs();
    }
    $("#imgIn", m).onchange = function(e){ addFiles(e.target.files); e.target.value = ""; };
    m.addEventListener("paste", function(e){ var items = (e.clipboardData && e.clipboardData.files) || []; if (items.length){ e.preventDefault(); addFiles(items); } });
    var drop = $("#imgDrop", m);
    drop.addEventListener("dragover", function(e){ e.preventDefault(); drop.classList.add("over"); });
    drop.addEventListener("dragleave", function(){ drop.classList.remove("over"); });
    drop.addEventListener("drop", function(e){ e.preventDefault(); drop.classList.remove("over"); addFiles(e.dataTransfer.files); });
    drawImgs();
    $("#fNo", m).onclick = function(){ added.forEach(function(a){ URL.revokeObjectURL(a.url); }); closeModal(); };
    if ($("#fDel", m)) $("#fDel", m).onclick = async function(){
      if (!confirm("이 FAQ를 삭제할까요?")) return;
      if (await deleteFaq(f)){ closeModal(); after && after(); }
    };
    $("#ff", m).addEventListener("submit", async function(e){
      e.preventDefault(); var fd = new FormData(e.target), btn = $(".form-actions .primary", m);
      var qt = fd.getAll("qt").join(", ");
      function v(k){ var x = String(fd.get(k) || "").trim(); return x || null; }
      var rec = { question: v("question"), qtype: qt || null, category: v("category") || catFromTypes(qt) || null, source: v("source") || "특수 문의", kind: v("source") === "반복 문의" ? v("kind") : null, asker_name: v("asker_name"), asker_dept: v("asker_dept"), asker_title: v("asker_title"),
        channel: v("channel"), asked_on: v("asked_on"), done_on: v("done_on"), status: v("status") || "완료", answerer: v("answerer"), caution: !!fd.get("caution"), detail: v("detail"), answer: v("answer") || "", updated_by: me.email, updated_at: new Date().toISOString() };
      if (rec.done_on && rec.asked_on && rec.done_on < rec.asked_on){ alert("완료 날짜가 문의 날짜보다 빠릅니다."); return; }
      if (isNew){ rec.sort = S.faq.length ? Math.max.apply(null, S.faq.map(function(z){ return z.sort || 0; })) + 1 : 1; }
      btn.disabled = true; btn.textContent = added.length ? "이미지 올리는 중…" : "저장 중…";
      var imgs = keep.slice();
      for (var i = 0; i < added.length; i++){
        var a = added[i], ext = ((a.file.name.split(".").pop() || "png").toLowerCase().replace(/[^a-z0-9]/g, "")) || "png";
        var path = "faq/" + todayStr().slice(0, 7) + "/" + Date.now().toString(36) + "-" + i + "." + ext;
        var up = await sb.storage.from(BUCKET).upload(path, a.file, { upsert: false, contentType: a.file.type });
        if (up.error){ alert("이미지를 올리지 못했습니다: " + up.error.message); btn.disabled = false; btn.textContent = "저장"; return; }
        imgs.push({ path: path, name: a.file.name, size: a.file.size });
      }
      rec.images = imgs;
      var fqB = isNew ? {} : Object.assign({}, f), x = isNew ? await sb.from("portal_faq").insert(rec).select("*") : await sb.from("portal_faq").update(rec).eq("id", f.id).select("*");
      if (x.error || !x.data || !x.data.length){ alert("저장하지 못했습니다: " + errMsg(x)); btn.disabled = false; btn.textContent = "저장"; return; }
      if (removed.length) sb.storage.from(BUCKET).remove(removed.map(function(r){ return r.path; })).then(function(){});
      added.forEach(function(a){ URL.revokeObjectURL(a.url); });
      if (isNew) S.faq.push(x.data[0]); else Object.assign(f, x.data[0]);
      if (isNew && f._missIds && f._missIds.length) await setBotMissHandled(f._missIds, true);
      logChange("faq", isNew ? "add" : "edit", rec.question, fqB, rec, { keysFromAfter: true }); closeModal(); toast("FAQ를 저장했습니다."); after && after();
    });
  }
  async function signedUrls(list){
    if (!list || !list.length) return [];
    var r = await sb.storage.from(BUCKET).createSignedUrls(list.map(function(x){ return x.path; }), 600);
    if (r.error || !r.data) return [];
    return r.data.map(function(d){ return d.signedUrl; });
  }
  async function deleteFaq(f){
    var x = await sb.from("portal_faq").delete().eq("id", f.id).select("id");
    if (x.error || !x.data || !x.data.length){ alert("삭제하지 못했습니다: " + errMsg(x)); return false; }
    if ((f.images || []).length) sb.storage.from(BUCKET).remove(f.images.map(function(r){ return r.path; })).then(function(){});
    S.faq = S.faq.filter(function(z){ return z.id !== f.id; }); logp("faq", "delete", f.question);
    return true;
  }
  function faqDetail(f, after){
    var w = can("home.faq", "write"), imgs = f.images || [];
    var m = showModal('<div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start"><div><div style="display:flex;gap:6px;flex-wrap:wrap">' + srcBadge(f) + (f.category ? '<span class="badge info">' + esc(f.category) + '</span>' : '') + statusBadge(f.status) + (f.kind ? '<span class="badge neutral">' + esc(f.kind) + '</span>' : '') + (f.caution ? '<span class="badge danger">주의</span>' : '') + (imgs.length ? '<span class="badge neutral">🖼 ' + imgs.length + '</span>' : '') + '</div>' +
      '<h3 style="font-size:18px;margin-top:8px">' + esc(f.question) + '</h3></div><button class="btn sm ghost" id="fx">닫기 ✕</button></div>' +
      '<div class="faq-meta"><div><span class="hint">유형</span>' + (f.qtype ? String(f.qtype).split(",").map(function(t){ return '<span class="chip">' + esc(t.trim()) + '</span>'; }).join(" ") : '-') + '</div>' +
      '<div><span class="hint">질문자</span>' + asker(f) + '</div><div><span class="hint">문의 수단</span>' + esc(f.channel || "-") + '</div>' +
      '<div><span class="hint">문의 날짜</span>' + esc(f.asked_on || "-") + '</div><div><span class="hint">완료 날짜</span>' + esc(f.done_on || "-") + '</div><div><span class="hint">답변자</span>' + (f.answerer ? chip(f.answerer) : "-") + '</div></div>' +
      (f.detail ? '<h4 class="faq-h">문의 내용</h4><div class="faq-box wraptext">' + esc(f.detail) + '</div>' : '') +
      '<h4 class="faq-h">답변</h4><div class="faq-box wraptext">' + (f.answer ? esc(f.answer) : '<span class="hint">답변 준비 중</span>') + '</div>' +
      (imgs.length ? '<h4 class="faq-h">첨부 이미지 (' + imgs.length + ')</h4><div class="img-grid view" id="fdImgs">' + imgs.map(function(im, i){ return '<a class="img-th" data-i="' + i + '" target="_blank" rel="noopener" title="' + esc(im.name || "") + ' · 눌러서 원본 보기"><img alt="' + esc(im.name || "첨부 이미지") + '"></a>'; }).join("") + '</div>' : '') +
      '<div class="modal-actions" style="margin-top:14px">' + (w ? '<button class="btn danger" id="fRm">삭제</button>' : '') + '<span style="margin-right:auto"></span>' + (f.source_url ? '<a class="btn sm ghost" href="' + esc(f.source_url) + '" target="_blank" rel="noopener">노션 원문 ↗</a>' : '') + (w ? '<button class="btn primary" id="fEd">수정</button>' : '') + '</div>', "wide");
    if (imgs.length) signedUrls(imgs).then(function(urls){ $all("#fdImgs .img-th", m).forEach(function(a, i){ if (urls[i]){ a.href = urls[i]; a.querySelector("img").src = urls[i]; } }); });
    $("#fx", m).onclick = closeModal;
    if ($("#fEd", m)) $("#fEd", m).onclick = function(){ openFaq(f, after); };
    if ($("#fRm", m)) $("#fRm", m).onclick = async function(){
      if (!confirm("'" + f.question + "' FAQ를 삭제할까요? 되돌릴 수 없습니다." + (imgs.length ? " 첨부 이미지 " + imgs.length + "장도 함께 지워집니다." : ""))) return;
      if (!(await deleteFaq(f))) return;
      closeModal(); toast("FAQ를 삭제했습니다.");
      if (location.hash.indexOf("#/faq/") === 0 && location.hash !== "#/faq/list") history.replaceState(null, "", "#/faq/list");
      after && after();
    };
  }

  /* ---------- FAQ page (inner page with inquiry analysis) ---------- */
  var PERIODS = [["all", "전체"], ["year", "올해"], ["12m", "최근 12개월"], ["6m", "최근 6개월"], ["3m", "최근 3개월"], ["month", "이번 달"]];
  function periodStart(p){
    var n = new Date(), d;
    if (p === "all") return null;
    if (p === "year") d = new Date(n.getFullYear(), 0, 1);
    else if (p === "month") d = new Date(n.getFullYear(), n.getMonth(), 1);
    else d = new Date(n.getFullYear(), n.getMonth() - (parseInt(p, 10) - 1), 1);
    return ymd(d);
  }
  var faqTab = "dash", faqDash = null;
  /* ---------- 챗봇 미답변 질문 (portal_chat_misses: FAQ 챗봇이 답하지 못한 질문) ---------- */
  var botMissFilter = "open", botMissQ = "";
  var BOT_REASON = { no_match: ["관련 FAQ 없음", "warn"], not_cited: ["FAQ 근거 없이 안내", "info"], refusal: ["답변 거절", "danger"] };
  function loadBotMissCount(){
    try {
      sb.from("portal_chat_misses").select("id", { count: "exact", head: true }).eq("handled", false).then(function(r){
        var el = $("#botMissN"); if (el && !r.error && r.count != null) el.textContent = r.count || "";
      });
    } catch(e){}
  }
  async function setBotMissHandled(ids, v){
    var x = await sb.from("portal_chat_misses").update({ handled: v, handled_by: v ? me.name : null, handled_at: v ? new Date().toISOString() : null }).in("id", ids).select("id");
    if (x.error || !x.data || !x.data.length){ alert("처리 상태를 바꾸지 못했습니다" + (x.error ? ": " + x.error.message : ". FAQ 쓰기 권한을 확인하세요.")); return false; }
    return true;
  }
  async function drawBotMisses(host){
    var w = can("home.faq", "write");
    var head = '<div class="panel-head"><div><h2>🤖 챗봇 미답변 질문</h2><div class="desc">직원용 FAQ 챗봇이 등록된 FAQ로 답하지 못한 질문입니다. 같은 질문은 묶어서 많이 물어본 순으로 보여 줍니다. 질문한 사람 정보는 저장하지 않으며 180일 뒤 자동 삭제됩니다.</div></div>';
    host.innerHTML = '<section class="panel" style="margin-top:0">' + head + '</div><p class="hint" style="padding:0 16px 16px">불러오는 중…</p></section>';
    var r = await sb.from("portal_chat_misses").select("*").order("created_at", { ascending: false }).limit(2000);
    if (faqTab !== "bot" || !document.body.contains(host)) return;
    if (r.error){
      host.innerHTML = '<section class="panel" style="margin-top:0">' + head + '</div><p class="hint" style="padding:0 16px 16px">목록을 불러오지 못했습니다: ' + esc(r.error.message) + '<br>Supabase SQL Editor에서 supabase/portal_chatbot.sql 을 실행했는지 확인하세요.</p></section>';
      return;
    }
    var all = r.data || [];
    function dt(x){ var d = new Date(x.created_at); return isNaN(d) ? "" : ymd(d) + " " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); }
    function groups(){
      var q = botMissQ.trim(), g = {}, order = [];
      all.forEach(function(x){
        if (botMissFilter === "open" && x.handled) return;
        if (botMissFilter === "done" && !x.handled) return;
        if (q && String(x.question).indexOf(q) < 0) return;
        var k = qKey(x.question) || x.id;
        if (!g[k]){ g[k] = { key: k, items: [] }; order.push(k); }
        g[k].items.push(x); // 최신순으로 들어오므로 items[0]이 가장 최근
      });
      return order.map(function(k){ return g[k]; }).sort(function(a, b){ return b.items.length - a.items.length || (a.items[0].created_at < b.items[0].created_at ? 1 : -1); });
    }
    function draw(){
      var open = all.filter(function(x){ return !x.handled; }).length;
      var el = $("#botMissN"); if (el) el.textContent = open || "";
      var gs = groups();
      host.innerHTML = '<section class="panel" style="margin-top:0">' + head +
        '<div class="rec-tools" style="margin:0"><select id="bmSel">' + [["open", "미처리"], ["done", "처리 완료"], ["all", "전체"]].map(function(o){ return '<option value="' + o[0] + '"' + (o[0] === botMissFilter ? " selected" : "") + '>' + o[1] + '</option>'; }).join("") + '</select>' +
        '<input type="search" id="bmQ" placeholder="질문 검색" value="' + esc(botMissQ) + '"></div></div>' +
        '<div class="hint" style="font-size:12px;margin:0 0 8px">미처리 ' + open + '건 · 표시 ' + gs.length + '개 질문' + (w ? ' · <b>FAQ로 등록</b>하면 답변을 적어 저장하는 즉시 챗봇에도 반영되고, 이 질문은 처리 완료로 바뀝니다.' : '') + '</div>' +
        '<div class="tbl-box" style="max-height:640px"><table class="rec compact"><thead><tr><th style="width:105px">최근 질문</th><th>질문</th><th style="width:70px">횟수</th><th style="width:130px">사유</th><th style="width:90px">상태</th>' + (w ? '<th style="width:150px"></th>' : '') + '</tr></thead><tbody>' +
        (gs.length ? gs.map(function(g, i){
          var x = g.items[0], rs = BOT_REASON[x.reason] || [x.reason || "-", "neutral"], done = g.items.every(function(y){ return y.handled; });
          var ans = x.bot_answer ? '<details style="margin-top:4px"><summary class="hint" style="font-size:11.5px;cursor:pointer">챗봇이 보여 준 답</summary><div class="hint" style="white-space:pre-wrap;font-size:12px">' + esc(x.bot_answer) + '</div></details>' : '';
          var others = g.items.length > 1 ? '<details style="margin-top:4px"><summary class="hint" style="font-size:11.5px;cursor:pointer">비슷한 질문 ' + (g.items.length - 1) + '건</summary><ul class="hint" style="font-size:12px;margin:4px 0;padding-left:18px">' + g.items.slice(1, 21).map(function(y){ return '<li>' + esc(y.question) + ' <span style="opacity:.7">(' + dt(y) + ')</span></li>'; }).join("") + '</ul></details>' : '';
          return '<tr><td class="mono" style="font-size:12px">' + dt(x) + '</td><td style="white-space:normal;min-width:220px">' + esc(x.question) + ans + others + '</td><td class="num">' + g.items.length + '</td>' +
            '<td><span class="badge ' + rs[1] + '">' + esc(rs[0]) + '</span></td><td>' + (done ? '<span class="badge good">처리 완료</span>' + (x.handled_by ? '<div class="hint" style="font-size:11px">' + esc(x.handled_by) + '</div>' : '') : '<span class="badge warn">미처리</span>') + '</td>' +
            (w ? '<td><div style="display:flex;flex-wrap:wrap;gap:4px">' + (done ? '<button class="btn sm" data-bmu="' + i + '">되돌리기</button>' : '<button class="btn sm primary" data-bmf="' + i + '">FAQ로 등록</button><button class="btn sm" data-bmd="' + i + '">처리 완료</button>') + '<button class="btn sm ghost" data-bmx="' + i + '" title="기록 삭제">삭제</button></div></td>' : '') + '</tr>';
        }).join("") : '<tr><td colspan="' + (w ? 6 : 5) + '" class="hint" style="text-align:center;padding:24px">' + (botMissFilter === "open" ? "미처리 질문이 없습니다." : "해당하는 질문이 없습니다.") + '</td></tr>') +
        '</tbody></table></div></section>';
      $("#bmSel").onchange = function(e){ botMissFilter = e.target.value; draw(); };
      $("#bmQ").addEventListener("input", function(e){ botMissQ = e.target.value; var pos = e.target.selectionStart; draw(); var q = $("#bmQ"); q.focus(); q.setSelectionRange(pos, pos); });
      function ids(i){ return gs[+i].items.map(function(y){ return y.id; }); }
      function setLocal(list, v){ all.forEach(function(y){ if (list.indexOf(y.id) >= 0){ y.handled = v; y.handled_by = v ? me.name : null; } }); }
      $all("[data-bmf]", host).forEach(function(b){ b.onclick = function(){
        var g = gs[+b.dataset.bmf], list = ids(b.dataset.bmf);
        openFaq({ question: g.items[0].question, source: "반복 문의", kind: "FAQ 미수록", status: "완료", detail: "FAQ 챗봇 미답변 질문 (" + g.items.length + "회)", _missIds: list }, function(){ setLocal(list, true); logp("faq", "chatmiss", "FAQ 등록: " + g.items[0].question); draw(); });
      }; });
      $all("[data-bmd]", host).forEach(function(b){ b.onclick = async function(){ var list = ids(b.dataset.bmd); if (await setBotMissHandled(list, true)){ setLocal(list, true); logp("faq", "chatmiss", "처리 완료: " + gs[+b.dataset.bmd].items[0].question); draw(); } }; });
      $all("[data-bmu]", host).forEach(function(b){ b.onclick = async function(){ var list = ids(b.dataset.bmu); if (await setBotMissHandled(list, false)){ setLocal(list, false); draw(); } }; });
      $all("[data-bmx]", host).forEach(function(b){ b.onclick = async function(){
        var g = gs[+b.dataset.bmx], list = ids(b.dataset.bmx);
        if (!confirm("이 질문 기록 " + list.length + "건을 삭제할까요? 되돌릴 수 없습니다.")) return;
        var x = await sb.from("portal_chat_misses").delete().in("id", list).select("id");
        if (x.error || !x.data || !x.data.length){ alert("삭제하지 못했습니다" + (x.error ? ": " + x.error.message : ". FAQ 쓰기 권한을 확인하세요.")); return; }
        all = all.filter(function(y){ return list.indexOf(y.id) < 0; }); logp("faq", "chatmiss", "삭제: " + g.items[0].question); draw();
      }; });
    }
    draw();
  }
  function renderFaqPage(arg){
    var openId = arg && arg !== "list" && arg !== "dash" && arg !== "bot" ? arg : null;
    faqTab = arg === "bot" ? "bot" : arg === "list" || openId ? "list" : "dash";
    if (openId){ faqCat = "전체"; faqQ = ""; faqKind = ""; faqType = ""; faqStatus = ""; faqAns = ""; faqSrc = ""; }
    app.innerHTML = shell('<div class="cat-head"><div class="crumb"><a href="#/">홈</a> › FAQ</div><h1><span>💬</span>FAQ</h1><p class="hint" style="margin:4px 0 14px;font-size:13px">자주 묻는 문의와 답변을 모으고, 카테고리별·기간별 문의 현황을 분석합니다. FAQ를 추가하거나 고치면 대시보드가 바로 갱신됩니다.</p></div>' +
      '<div class="cat-wrap"><aside class="side"><div class="side-title">FAQ</div>' +
      '<a class="side-link' + (faqTab === "dash" ? " on" : "") + '" href="#/faq">📊 FAQ 대시보드</a><a class="side-link' + (faqTab === "list" ? " on" : "") + '" href="#/faq/list">📋 FAQ 목록 <span class="hint" style="margin-left:auto;font-size:11.5px">' + S.faq.length + '</span></a>' +
      '<a class="side-link' + (faqTab === "bot" ? " on" : "") + '" href="#/faq/bot">🤖 챗봇 미답변 <span class="hint" id="botMissN" style="margin-left:auto;font-size:11.5px"></span></a></aside>' +
      '<div class="cat-main" id="fqMain"></div></div>', "FAQ");
    wireShell();
    drawFaqPage();
    if (openId){ var f = S.faq.filter(function(x){ return x.id === openId; })[0]; if (f) faqDetail(f, drawFaqPage); }
  }
  /* ---------- FAQ 대시보드 내보내기 (경영진 보고용) ---------- */
  function loadScript(src){ return new Promise(function(res, rej){ if (document.querySelector('script[src="' + src + '"]')) return res(); var s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = function(){ rej(new Error("스크립트를 불러오지 못했습니다: " + src)); }; document.head.appendChild(s); }); }
  function faqExportExcel(){
    if (!window.XLSX || !faqDash){ alert("엑셀 도구를 불러오지 못했습니다. 새로고침 후 다시 시도하세요."); return; }
    var D = faqDash, n = D.inP.length, sp = n - D.repAll, today = todayStr();
    var pct = function(a, b){ return b ? Math.round(a / b * 1000) / 10 : 0; };
    var wb = XLSX.utils.book_new();
    function sheet(name, rows, widths){ var ws = XLSX.utils.aoa_to_sheet(rows); ws["!cols"] = widths.map(function(w){ return { wch: w }; }); XLSX.utils.book_append_sheet(wb, ws, name); }
    sheet("요약", [
      ["HRM 노무관리파트 FAQ 문의 현황"], [],
      ["기간", D.plabel + " (" + (D.from || "전체") + " ~ " + today + ")"], ["기준일", today], ["작성", me.name], [],
      ["항목", "값", "비고"],
      ["기간 내 문의 건수", n, "전체 FAQ " + D.total + "건"],
      ["이번 달 문의", D.cThis, "지난달 " + D.cPrev + "건"],
      ["가장 많은 분류", D.catRows[0] ? D.catRows[0][0] : "-", D.catRows[0] ? D.catRows[0][1] + "건 (" + pct(D.catRows[0][1], n) + "%)" : ""],
      ["진행 중 문의", D.open, ""],
      ["반복 문의", D.repAll, pct(D.repAll, n) + "%"],
      ["특수 문의", sp, pct(sp, n) + "%"],
      ["최근 3개월 반복 문의 비율(%)", D.last3 == null ? "-" : Math.round(D.last3 * 10) / 10, D.prev3 == null ? "직전 3개월 데이터 없음" : "직전 3개월 " + Math.round(D.prev3 * 10) / 10 + "%"],
      D.noDate ? ["날짜 없는 문의", D.noDate, "기간 분석에서 제외"] : []
    ], [30, 26, 30]);
    sheet("카테고리별", [["분류", "건수", "비율(%)"]].concat(D.catRows.map(function(r){ return [r[0], r[1], pct(r[1], n)]; })).concat([["합계", n, 100]]), [16, 10, 10]);
    sheet("유형별", [["유형", "건수", "비율(%)"]].concat(Object.keys(D.byTypeP).sort(function(a, b){ return D.byTypeP[b] - D.byTypeP[a]; }).map(function(t){ return [t, D.byTypeP[t], pct(D.byTypeP[t], n)]; })), [18, 10, 10]);
    sheet("월별 추이", [["월", "전체", "반복 문의", "특수 문의", "반복 비율(%)"]].concat(D.rs.map(function(x){ return [x.k, x.n, x.rep, x.sp, x.n ? pct(x.rep, x.n) : ""]; })), [10, 8, 10, 10, 12]);
    sheet("문의 목록", [["문의 구분", "질문", "분류", "유형", "질문자", "소속", "직책", "문의날짜", "완료날짜", "진행현황", "답변자"]].concat(sortFaq(D.inP).map(function(f){ return [srcOf(f), f.question, f.category || "", f.qtype || "", f.asker_name || "", f.asker_dept || "", f.asker_title || "", f.asked_on || "", f.done_on || "", f.status || "", f.answerer || ""]; })), [10, 46, 10, 26, 10, 24, 8, 12, 12, 10, 10]);
    XLSX.writeFile(wb, "FAQ_문의현황_" + D.plabel.replace(/\s/g, "") + "_" + today + ".xlsx");
    logp("faq", "export", "xlsx " + D.plabel);
  }
  function faqExportPdf(btn){ return exportPdf(btn, $("#faqDash"), "FAQ_문의현황_" + faqDash.plabel.replace(/\s/g, "") + "_" + todayStr() + ".pdf", "faq", "pdf " + faqDash.plabel); }
  // 화면 영역을 A4 가로 PDF로 (밝은 테마로 캡처, 페이지 나눔)
  async function exportPdf(btn, el, fileName, logArea, logMsg){
    if (!el) return;
    var label = btn.textContent; btn.disabled = true; btn.textContent = "PDF 만드는 중…";
    var root = document.documentElement, prevTheme = root.getAttribute("data-theme");
    try {
      await loadScript("https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js");
      await loadScript("https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js");
      root.setAttribute("data-theme", "light"); el.classList.add("printing");
      await new Promise(function(r){ setTimeout(r, 120); });
      var canvas = await window.html2canvas(el, { scale: 2, backgroundColor: "#ffffff", logging: false });
      if (!canvas || !canvas.width || !canvas.height) throw new Error("화면을 캡처하지 못했습니다.");
      var pdf = new window.jspdf.jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
      var pw = pdf.internal.pageSize.getWidth(), ph = pdf.internal.pageSize.getHeight(), mg = 10;
      var iw = pw - mg * 2, pxPerMm = canvas.width / iw, pagePx = Math.max(200, Math.floor((ph - mg * 2) * pxPerMm));
      for (var y = 0, page = 0; y < canvas.height; y += pagePx, page++){
        var h = Math.min(pagePx, canvas.height - y), part = document.createElement("canvas"); part.width = canvas.width; part.height = h;
        part.getContext("2d").drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h);
        if (page) pdf.addPage();
        pdf.addImage(part.toDataURL("image/jpeg", 0.9), "JPEG", mg, mg, iw, h / pxPerMm);
      }
      pdf.save(fileName);
      logp(logArea, "export", logMsg);
    } catch(err){ alert("PDF를 만들지 못했습니다: " + err.message); }
    finally {
      el.classList.remove("printing");
      if (prevTheme == null) root.removeAttribute("data-theme"); else root.setAttribute("data-theme", prevTheme);
      btn.disabled = false; btn.textContent = label;
    }
  }
  function goFaqList(){ if (location.hash === "#/faq/list") drawFaqPage(); else location.hash = "#/faq/list"; }
  function drawFaqPage(){
    var host = $("#fqMain"); if (!host) return;
    if (faqTab === "bot"){ drawBotMisses(host); return; }
    loadBotMissCount();
    var w = can("home.faq", "write"), from = periodStart(faqPeriod);
    var dated = S.faq.filter(function(f){ return !!faqDate(f); });
    var inP = S.faq.filter(function(f){ var d = faqDate(f); return !from || (d && d >= from); });
    var noDate = S.faq.length - dated.length;
    var byCat = {}; inP.forEach(function(f){ var c = f.category || "미분류"; byCat[c] = (byCat[c] || 0) + 1; });
    var catRows = Object.keys(byCat).map(function(c){ return [c, byCat[c]]; }).sort(function(a, b){ return b[1] - a[1] || a[0].localeCompare(b[0]); });
    var maxC = catRows.length ? catRows[0][1] : 0;
    var now = new Date(), months = [];
    var startD = from ? parseD(from) : (dated.length ? parseD(dated.map(faqDate).sort()[0]) : new Date(now.getFullYear(), now.getMonth(), 1));
    var sm = new Date(startD.getFullYear(), startD.getMonth(), 1);
    var span = (now.getFullYear() - sm.getFullYear()) * 12 + now.getMonth() - sm.getMonth();
    if (span > 23) sm = new Date(now.getFullYear(), now.getMonth() - 23, 1);
    for (var d = new Date(sm); d <= now; d.setMonth(d.getMonth() + 1)) months.push(d.getFullYear() + "-" + pad(d.getMonth() + 1));
    var byM = {}; dated.forEach(function(f){ var k = faqDate(f).slice(0, 7); byM[k] = (byM[k] || 0) + 1; });
    var maxM = Math.max.apply(null, months.map(function(k){ return byM[k] || 0; }).concat([1]));
    var thisM = ymd(now).slice(0, 7), prevD = new Date(now.getFullYear(), now.getMonth() - 1, 1), prevM = prevD.getFullYear() + "-" + pad(prevD.getMonth() + 1);
    var cThis = byM[thisM] || 0, cPrev = byM[prevM] || 0, delta = cThis - cPrev;
    var open = S.faq.filter(function(f){ return f.status === "진행 중"; }).length;
    var byTypeP = {}; inP.forEach(function(f){ String(f.qtype || "").split(",").forEach(function(t){ t = t.trim(); if (t) byTypeP[t] = (byTypeP[t] || 0) + 1; }); });
    var topTypes = Object.keys(byTypeP).sort(function(a, b){ return byTypeP[b] - byTypeP[a]; }).slice(0, 8), maxT = topTypes.length ? byTypeP[topTypes[0]] : 0;
    var plabel = PERIODS.filter(function(p){ return p[0] === faqPeriod; })[0][1];

    var h = "";
    if (faqTab === "dash"){
    h += '<div class="rec-tools" role="group" aria-label="분석 기간">' + PERIODS.map(function(p){ return '<button class="btn sm' + (p[0] === faqPeriod ? " primary" : "") + '" data-pd="' + p[0] + '">' + p[1] + '</button>'; }).join("") +
      '<span class="grow"></span><span class="hint" style="font-size:12px">문의 날짜 기준' + (noDate ? ' · 날짜 없는 ' + noDate + '건은 기간 분석에서 제외' : '') + '</span>' +
      '<button class="btn sm" id="dPdf">⬇ PDF 다운로드</button><button class="btn sm" id="dXls">⬇ 엑셀 다운로드</button></div>';
    h += '<div id="faqDash"><div class="rpt-h"><div><b>FAQ 문의 현황</b><span>HRM팀 노무관리파트</span></div><div class="rpt-m">기간: ' + esc(plabel) + ' (' + (from || (dated.length ? dated.map(faqDate).sort()[0] : "-")) + ' ~ ' + todayStr() + ')<br>기준일 ' + todayStr() + ' · 작성 ' + esc(me.name) + '</div></div>';
    h += '<div class="kpis">' +
      '<div class="kpi"><div class="k">' + esc(plabel) + ' 문의</div><div class="v">' + inP.length + '<small>건</small></div><div class="s">전체 ' + S.faq.length + '건</div></div>' +
      '<div class="kpi"><div class="k">이번 달</div><div class="v">' + cThis + '<small>건</small></div><div class="s">지난달 ' + cPrev + '건 · ' + (delta === 0 ? "변동 없음" : (delta > 0 ? "▲ " + delta : "▼ " + (-delta)) + "건") + '</div></div>' +
      '<div class="kpi"><div class="k">가장 많은 분류</div><div class="v" style="font-size:20px;font-family:var(--font-body)">' + (catRows[0] ? esc(catRows[0][0]) : "-") + '</div><div class="s">' + (catRows[0] ? catRows[0][1] + "건 · " + Math.round(catRows[0][1] / inP.length * 100) + "%" : "") + '</div></div>' +
      '<div class="kpi"><div class="k">진행 중</div><div class="v">' + open + '<small>건</small></div><div class="s">' + (open ? '<a href="#" id="kOpen">진행 중인 문의 보기</a>' : "모두 완료") + '</div></div></div>';
    h += '<div class="an-grid"><section class="panel" style="margin-top:0"><div class="panel-head"><div><h2>카테고리별 문의 비율</h2><div class="desc">' + esc(plabel) + ' · ' + inP.length + '건</div></div></div>' +
      (catRows.length ? '<div class="hbars">' + catRows.map(function(r){ var pct = inP.length ? Math.round(r[1] / inP.length * 1000) / 10 : 0;
        return '<button class="hb' + (faqCat === r[0] ? " on" : "") + '" data-hc="' + esc(r[0]) + '" title="' + esc(r[0]) + ': ' + r[1] + '건 (' + pct + '%) · 눌러서 목록 거르기"><span class="hl">' + esc(r[0]) + '</span><span class="ht"><i style="width:' + Math.max(2, r[1] / maxC * 100) + '%"></i></span><span class="hv"><b>' + r[1] + '</b>건 · ' + pct + '%</span></button>'; }).join("") + '</div>'
        : '<p class="hint">이 기간에 문의가 없습니다.</p>') +
      (topTypes.length ? '<h3 style="font-size:13.5px;margin:16px 0 6px">많이 묻는 유형 (상위 8)</h3><div class="hbars">' + topTypes.map(function(t){ return '<button class="hb' + (faqType === t ? " on" : "") + '" data-ht="' + esc(t) + '" title="' + esc(t) + ': ' + byTypeP[t] + '건 · 눌러서 목록 거르기"><span class="hl">' + esc(t) + '</span><span class="ht"><i style="width:' + Math.max(2, byTypeP[t] / maxT * 100) + '%"></i></span><span class="hv"><b>' + byTypeP[t] + '</b>건</span></button>'; }).join("") + '</div>' : '') + '</section>' +
      '<section class="panel" style="margin-top:0"><div class="panel-head"><div><h2>기간별 문의 건수</h2><div class="desc">월별 · ' + months[0] + ' ~ ' + months[months.length - 1] + '</div></div></div>' +
      '<div class="cols" style="--n:' + months.length + '">' + months.map(function(k){ var v = byM[k] || 0;
        return '<div class="col" title="' + k + ': ' + v + '건"><span class="cv2">' + (v || "") + '</span><i style="height:' + (v / maxM * 100) + '%"></i><span class="cl">' + (k.slice(5) === "01" || k === months[0] ? k.slice(2, 4) + "." : "") + +k.slice(5) + '월</span></div>'; }).join("") + '</div></section></div>';
    }
    // 반복·특수 문의 추이 (월별)
    var rs = months.map(function(k){ var l = dated.filter(function(f){ return faqDate(f).slice(0, 7) === k; }); var r = l.filter(function(f){ return srcOf(f) === "반복 문의"; }).length; return { k: k, rep: r, sp: l.length - r, n: l.length }; });
    function share(arr){ var n = 0, r = 0; arr.forEach(function(x){ n += x.n; r += x.rep; }); return n ? r / n * 100 : null; }
    var last3 = share(rs.slice(-3)), prev3 = share(rs.slice(-6, -3));
    var repAll = inP.filter(function(f){ return srcOf(f) === "반복 문의"; }).length;
    function trendTxt(cur, prev, label){ if (cur == null) return label + " 데이터 없음"; if (prev == null) return label + " " + Math.round(cur) + "% (비교할 직전 기간 없음)"; var d = Math.round((cur - prev) * 10) / 10; return label + " " + Math.round(cur) + "% · 직전 3개월 " + Math.round(prev) + "% 대비 " + (d === 0 ? "변동 없음" : (d > 0 ? '<b class="up">▲ ' + d + '%p 증가</b>' : '<b class="down">▼ ' + (-d) + '%p 감소</b>')); }
    var maxN = Math.max.apply(null, rs.map(function(x){ return x.n; }).concat([1]));
    faqDash = { plabel: plabel, from: from, inP: inP, total: S.faq.length, cThis: cThis, cPrev: cPrev, open: open, catRows: catRows, byTypeP: byTypeP, rs: rs, last3: last3, prev3: prev3, repAll: repAll, noDate: noDate };
    if (faqTab === "dash")
    h += '<section class="panel"><div class="panel-head"><div><h2>반복 문의 · 특수 문의 추이</h2><div class="desc">' + esc(plabel) + ' 반복 ' + repAll + '건 · 특수 ' + (inP.length - repAll) + '건' + (inP.length ? ' (반복 ' + Math.round(repAll / inP.length * 100) + '%)' : '') + '</div></div>' +
      '<div class="legend"><span class="lg rep"></span>반복 문의<span class="lg sp"></span>특수 문의</div></div>' +
      '<div class="trend-note">' + trendTxt(last3, prev3, "최근 3개월 반복 문의 비율") + '<br>' + trendTxt(last3 == null ? null : 100 - last3, prev3 == null ? null : 100 - prev3, "최근 3개월 특수 문의 비율") + '</div>' +
      '<div class="cols stack" style="--n:' + rs.length + '">' + rs.map(function(x){
        var tip = x.k + ": 반복 " + x.rep + "건 · 특수 " + x.sp + "건" + (x.n ? " (반복 " + Math.round(x.rep / x.n * 100) + "%)" : "");
        return '<div class="col" title="' + tip + '"><span class="cv2">' + (x.n ? Math.round(x.rep / x.n * 100) + "%" : "") + '</span><div class="stk" style="height:' + (x.n / maxN * 100) + '%"><i class="sp" style="flex:' + x.sp + '"></i><i class="rep" style="flex:' + x.rep + '"></i></div><span class="cl">' + (x.k.slice(5) === "01" || x.k === rs[0].k ? x.k.slice(2, 4) + "." : "") + +x.k.slice(5) + '월</span></div>'; }).join("") + '</div>' +
      '<p class="hint" style="font-size:11.5px;margin:6px 0 0">막대 높이 = 월별 전체 문의 건수, 막대 위 % = 그 달의 반복 문의 비율. 반복 문의 비율이 늘면 FAQ로 해결할 수 있는 문의가 많다는 뜻입니다.</p>' +
      '<div class="scrollx" style="margin-top:10px"><table class="tbl" style="min-width:0"><thead><tr><th>월</th>' + rs.map(function(x){ return '<th class="n">' + +x.k.slice(5) + '월</th>'; }).join("") + '</tr></thead><tbody>' +
      '<tr><td>반복</td>' + rs.map(function(x){ return '<td class="n">' + x.rep + '</td>'; }).join("") + '</tr><tr><td>특수</td>' + rs.map(function(x){ return '<td class="n">' + x.sp + '</td>'; }).join("") + '</tr>' +
      '<tr><td>반복 비율</td>' + rs.map(function(x){ return '<td class="n">' + (x.n ? Math.round(x.rep / x.n * 100) + "%" : "-") + '</td>'; }).join("") + '</tr></tbody></table></div></section></div>';
    var cats = ["전체"]; S.faq.forEach(function(f){ if (f.category && cats.indexOf(f.category) < 0) cats.push(f.category); });
    var answerers = ["이혜린", "김고은", "김보결", "전현주"];
    function filtered(){ var q = faqQ.trim(); return sortFaq(S.faq.filter(function(f){ return (faqCat === "전체" || f.category === faqCat) && (!faqSrc || srcOf(f) === faqSrc) && (!faqKind || f.kind === faqKind) && (!faqStatus || (f.status || "완료") === faqStatus) && (!faqAns || String(f.answerer || "").split(",").map(function(s){ return s.trim(); }).indexOf(faqAns) >= 0) &&
      (!faqType || String(f.qtype || "").split(",").map(function(t){ return t.trim(); }).indexOf(faqType) >= 0) &&
      (!q || [f.question, f.answer, f.detail, f.asker_name, f.asker_dept, f.qtype].join(" ").indexOf(q) >= 0); })); }
    function rowsHtml(list){ return list.length ? list.map(function(f){
        return '<tr class="clk" data-fid="' + esc(f.id) + '" tabindex="0"><td>' + srcBadge(f) + '</td><td class="fq-t">' + (f.caution ? '<span class="badge danger" style="font-size:10px">주의</span> ' : '') + esc(f.question) + ((f.images || []).length ? ' <span title="첨부 이미지 ' + f.images.length + '장">🖼</span>' : '') + '</td><td class="fq-ty">' + esc(f.qtype || "") + '</td><td>' + asker(f) + '</td>' +
          '<td>' + esc(f.asked_on || "") + '</td><td>' + esc(f.done_on || "") + '</td><td>' + statusBadge(f.status) + '</td><td>' + (f.answerer ? chip(f.answerer) : "") + '</td></tr>';
      }).join("") : '<tr><td colspan="8" class="hint" style="padding:18px">해당하는 FAQ가 없습니다.</td></tr>'; }
    var list = filtered();
    if (faqTab === "list")
    h += '<section class="panel" style="margin-top:0"><div class="panel-head"><div><h2>FAQ 목록</h2><div class="desc"><span id="fqCnt">' + list.length + '</span>건 · 행을 누르면 문의 내용과 답변이 열립니다</div></div>' +
      '<div class="rec-tools" style="margin:0"><select id="fsrcSel"><option value="">반복·특수 전체</option>' + FAQ_SRC.map(function(s){ return '<option' + (s === faqSrc ? " selected" : "") + '>' + s + '</option>'; }).join("") + '</select><select id="ftSel"><option value="">전체 유형</option>' + FAQ_TYPES.map(function(t){ return '<option' + (t === faqType ? " selected" : "") + '>' + t + '</option>'; }).join("") + '</select>' +
      '<select id="fsSel"><option value="">전체 진행현황</option>' + FAQ_STATUS.map(function(s){ return '<option' + (s === faqStatus ? " selected" : "") + '>' + s + '</option>'; }).join("") + '</select>' +
      '<select id="faSel"><option value="">전체 답변자</option>' + answerers.map(function(s){ return '<option' + (s === faqAns ? " selected" : "") + '>' + esc(s) + '</option>'; }).join("") + '</select>' +
      '<select id="fkSel"><option value="">반복 세부 구분</option>' + ["단순 반복", "개별 판단", "FAQ 미수록"].map(function(k){ return '<option' + (k === faqKind ? " selected" : "") + '>' + k + '</option>'; }).join("") + '</select>' +
      '<input type="search" id="fpq" placeholder="질문·답변·질문자 검색" value="' + esc(faqQ) + '"><button class="btn sm" id="fpCsv">CSV</button>' + (w ? '<button class="btn sm primary" id="fpAdd">+ FAQ 추가</button>' : '') + '</div></div>' +
      '<div class="faq-tabs">' + cats.map(function(c){ return '<button data-fc="' + esc(c) + '" class="' + (c === faqCat ? "on" : "") + '">' + esc(c) + '</button>'; }).join("") + '</div>' +
      '<div class="tbl-box" style="max-height:640px"><table class="rec compact faq-tbl"><thead><tr><th>문의 구분</th><th>질문</th><th>유형</th><th>질문자 (이름/소속/직책)</th><th>문의날짜</th><th>완료날짜</th><th>진행현황</th><th>답변자</th></tr></thead><tbody id="fqBody">' +
      rowsHtml(list) + '</tbody></table></div></section>';
    host.innerHTML = h;
    function redraw(){ drawFaqPage(); }
    $all("[data-pd]", host).forEach(function(b){ b.onclick = function(){ faqPeriod = b.dataset.pd; redraw(); }; });
    $all("[data-hc]", host).forEach(function(b){ b.onclick = function(){ faqCat = b.dataset.hc; goFaqList(); }; });
    $all("[data-ht]", host).forEach(function(b){ b.onclick = function(){ faqType = b.dataset.ht; goFaqList(); }; });
    $all("[data-fc]", host).forEach(function(b){ b.onclick = function(){ faqCat = b.dataset.fc; redraw(); }; });
    if ($("#kOpen")) $("#kOpen").onclick = function(e){ e.preventDefault(); faqStatus = "진행 중"; goFaqList(); };
    if ($("#dXls")) $("#dXls").onclick = faqExportExcel;
    if ($("#dPdf")) $("#dPdf").onclick = function(){ faqExportPdf(this); };
    if (faqTab !== "list") return;
    $("#ftSel").onchange = function(e){ faqType = e.target.value; redraw(); };
    $("#fsrcSel").onchange = function(e){ faqSrc = e.target.value; redraw(); };
    $("#fsSel").onchange = function(e){ faqStatus = e.target.value; redraw(); };
    $("#faSel").onchange = function(e){ faqAns = e.target.value; redraw(); };
    $("#fkSel").onchange = function(e){ faqKind = e.target.value; redraw(); };
    $("#fpq").addEventListener("input", function(e){ faqQ = e.target.value; list = filtered(); $("#fqBody").innerHTML = rowsHtml(list); $("#fqCnt").textContent = list.length; wireRows(); });
    $("#fpCsv").onclick = function(){ downloadCsv("FAQ", [["문의 구분", function(f){ return srcOf(f); }], ["질문", function(f){ return f.question; }], ["유형", function(f){ return f.qtype; }], ["분류", function(f){ return f.category; }], ["구분", function(f){ return f.kind; }], ["질문자", function(f){ return f.asker_name; }], ["소속", function(f){ return f.asker_dept; }], ["직책", function(f){ return f.asker_title; }], ["문의수단", function(f){ return f.channel; }], ["문의날짜", function(f){ return f.asked_on; }], ["완료날짜", function(f){ return f.done_on; }], ["진행현황", function(f){ return f.status; }], ["답변자", function(f){ return f.answerer; }], ["주의", function(f){ return f.caution ? "Y" : ""; }], ["문의 내용", function(f){ return f.detail; }], ["답변", function(f){ return f.answer; }]], list); };
    if ($("#fpAdd")) $("#fpAdd").onclick = function(){ openFaq(null, redraw); };
    function wireRows(){ $all("#fqBody tr[data-fid]").forEach(function(tr){ function o(){ faqDetail(S.faq.filter(function(f){ return f.id === tr.dataset.fid; })[0], redraw); } tr.onclick = o; tr.onkeydown = function(e){ if (e.key === "Enter") o(); }; }); }
    wireRows();
  }

  /* =====================================================================
     CATEGORY
     ===================================================================== */
  function renderCategory(c, menu, sub){
    if (c.id === "att" && menu === "automail"){ location.replace("#/automail" + (sub ? "/" + sub : "")); return; }
    if (c.id === "leave" && menu === "annual" && sub === "mail"){ location.replace("#/automail/settle"); return; }
    var menus = c.menus.filter(function(m){ return level(c.id + "." + m[0]) >= 1; });
    if (!menus.length){ location.hash = "#/"; return; }
    if (!menu || !menus.some(function(m){ return m[0] === menu; })) menu = menus[0][0];
    var head = '<div class="cat-head"><div class="crumb"><a href="#/">홈</a> › ' + esc(c.name) + '</div><h1><span>' + c.ic + '</span>' + esc(c.name) + '</h1>' +
      '<nav class="tabs">' + menus.map(function(m){ var l = level(c.id + "." + m[0]); return '<a href="#/c/' + c.id + '/' + m[0] + '" class="' + (m[0] === menu ? "on" : "") + '">' + esc(m[1]) + '<span class="lv">' + LV_LABEL[Object.keys(LV)[l]] + '</span></a>'; }).join("") + '</nav></div>';
    var key = c.id + "." + menu;
    if (menu === "manual"){ app.innerHTML = shell(head + '<div class="cat-wrap" id="cw"></div>', c.name); renderManual(c, key, sub); }
    else if (c.id === "att" && menu === "worktypes"){ app.innerHTML = shell(head + '<div class="cat-wrap"><div class="cat-main" id="cm"></div></div>', c.name); if (sub === "exceptions" || sub === "list") renderWorktypes(c, sub === "list" ? "worktypes" : "exceptions"); else renderWtStats(c); }
    else if (c.id === "leave" && menu === "annual"){ app.innerHTML = shell(head + '<div class="cat-wrap"><div class="cat-main" id="cm"></div></div>', c.name); renderAnnual(c, sub); }
    else if (c.id === "rules" && menu === "docs"){ app.innerHTML = shell(head + '<div class="cat-wrap"><div class="cat-main" id="cm"></div></div>', c.name); renderRules(c, sub); }
    else if (GEN_MENU[key]){ app.innerHTML = shell(head + '<div class="cat-wrap"><div class="cat-main" id="cm"></div></div>', c.name); if ((key === "case.cases" && can("case.discipline", "read")) || (key === "case.discipline" && can("case.cases", "read"))) loadRecs("case", key === "case.cases" ? "discipline" : "cases").catch(function(){}).then(function(){ renderGen(c, GEN_MENU[key], sub); }); else renderGen(c, GEN_MENU[key], sub); }
    else if (c.id === "att" && menu === "violations"){ app.innerHTML = shell(head + '<div class="cat-wrap"><div class="cat-main" id="cm"></div></div>', c.name); renderViol(c, sub); }
    else {
      app.innerHTML = shell(head + '<div class="cat-wrap"><div class="cat-main"><div class="soon-box"><div class="ic">' + c.ic + '</div><h2>' + esc(c.name) + ' 메뉴는 준비 중입니다</h2>' +
        '<p>근태 카테고리와 같은 틀(상단 메뉴 · 왼쪽 절차 · 관리표)로 이어서 구성할 예정입니다.</p>' +
        (c.src ? '<p class="hint" style="margin-top:16px">옮겨 올 노션 원문</p><ul>' + c.src.map(function(s){ return '<li>' + esc(s) + '</li>'; }).join("") + '</ul>' : '') +
        (c.link ? '<p><a class="btn primary" href="' + c.link + '" target="_blank" rel="noopener">근로감독 대시보드 열기 ↗</a></p>' : '') + '</div></div></div>', c.name);
    }
    wireShell();
  }

  /* ---------- manual (pages) ---------- */
  var manualEditing = false, tocEditing = false, tocDraft = null;
  function manualPages(c){ return S.pages.filter(function(p){ return p.cat === c.id && p.menu === "manual"; }).sort(function(a, b){ return a.grp_sort - b.grp_sort || a.sort - b.sort; }); }
  function groupNames(list){ var g = []; list.forEach(function(p){ if (g.indexOf(p.grp) < 0) g.push(p.grp); }); return g; }
  // display order: group → top-level page → its sub-pages. Sub-pages always follow their parent's group.
  function tocDepth(d, x){ var n = 0, p = x, ids = {}; d.forEach(function(y){ ids[y.id] = y; }); while (p && p.parent && ids[p.parent] && n < 5){ p = ids[p.parent]; n++; } return n; }
  function tocHeight(d, x){ var kids = d.filter(function(y){ return y.parent === x.id; }); return kids.length ? 1 + Math.max.apply(null, kids.map(function(k){ return tocHeight(d, k); })) : 0; }
  function normalizeDraft(d){   // 목차는 3단계(문서 › 하위 › 그 하위)까지
    var ids = {}; d.forEach(function(x){ ids[x.id] = x; });
    d.forEach(function(x){ if (x.parent && (!ids[x.parent] || tocDepth(d, ids[x.parent]) >= 2)) x.parent = null; });
    d.forEach(function(x){ var r = x, n = 0; while (r.parent && ids[r.parent] && n < 5){ r = ids[r.parent]; n++; } x.grp = r.grp; });
    var out = [];
    function push(x){ out.push(x); d.forEach(function(y){ if (y.parent === x.id) push(y); }); }
    groupNames(d.filter(function(x){ return !x.parent; }).concat(d.filter(function(x){ return x.parent; }))).forEach(function(g){
      d.forEach(function(x){ if (x.grp === g && !x.parent) push(x); });
    });
    return out;
  }
  function flatPages(list){ return normalizeDraft(list.map(function(p){ return { id: p.id, grp: p.grp, parent: p.parent || null, title: p.title, ref: p }; })).map(function(x){ return x.ref; }); }
  // ordered: [{id, grp, parent, title?}] → writes grp / grp_sort / sort / parent (/ title) for rows that changed
  async function saveOrder(ordered){
    ordered = normalizeDraft(ordered);
    var gOrder = groupNames(ordered), cnt = {}, todo = [];
    ordered.forEach(function(o){
      cnt[o.grp] = (cnt[o.grp] || 0) + 1;
      var p = S.pages.filter(function(x){ return x.id === o.id; })[0]; if (!p) return;
      var v = { grp: o.grp, grp_sort: (gOrder.indexOf(o.grp) + 1) * 10, sort: cnt[o.grp], parent: o.parent || null };
      if (o.title && o.title !== p.title) v.title = o.title;
      if (p.grp !== v.grp || p.grp_sort !== v.grp_sort || p.sort !== v.sort || (p.parent || null) !== v.parent || v.title) todo.push([p, v]);
    });
    for (var i = 0; i < todo.length; i++){
      var r = await sb.from("portal_pages").update(todo[i][1]).eq("id", todo[i][0].id).select("id");
      if (r.error || !r.data || !r.data.length){ alert("목차를 저장하지 못했습니다: " + errMsg(r)); return false; }
      Object.assign(todo[i][0], todo[i][1]);
    }
    S.pages.sort(function(a, b){ return a.grp_sort - b.grp_sort || a.sort - b.sort; });
    if (todo.length) logp("pages", "order", todo.length + "건");
    return true;
  }
  // position controls for the page editor and "문서 추가": group / 상위 목차 / 순서
  function posControls(list, curGrp){
    return '<div class="pos-row"><span class="hint">목차 위치</span><select id="posGrp">' + groupNames(list).map(function(g){ return '<option' + (g === curGrp ? " selected" : "") + '>' + esc(g) + '</option>'; }).join("") + '<option value="__new">+ 새 그룹…</option></select>' +
      '<select id="posPar" title="상위 목차"></select><select id="posAfter" title="순서"></select></div>';
  }
  function wirePos(root, list, self, cur){
    var gs = $("#posGrp", root), ps = $("#posPar", root), af = $("#posAfter", root);
    var hasKids = self && list.some(function(p){ return p.parent === self.id; });
    function fillPar(sel){
      var tops = list.filter(function(p){ return p.grp === gs.value && !p.parent && (!self || p.id !== self.id); });
      ps.innerHTML = '<option value="">상위 목차 없음(1단계)</option>' + (hasKids ? "" : tops.map(function(p){ return '<option value="' + esc(p.id) + '">' + esc(p.title) + ' 아래(2단계)</option>'; }).join(""));
      ps.value = sel && tops.some(function(p){ return p.id === sel; }) && !hasKids ? sel : "";
    }
    function fillAfter(sel){
      var sibs = list.filter(function(p){ return p.grp === gs.value && (p.parent || "") === ps.value && (!self || p.id !== self.id); });
      af.innerHTML = '<option value="__first">맨 앞</option>' + sibs.map(function(p){ return '<option value="' + esc(p.id) + '">' + esc(p.title) + ' 다음</option>'; }).join("");
      af.value = sel === "__first" ? "__first" : sel && sibs.some(function(p){ return p.id === sel; }) ? sel : (sibs.length ? sibs[sibs.length - 1].id : "__first");
    }
    gs.addEventListener("change", function(){
      if (gs.value === "__new"){
        var n = (window.prompt("새 그룹 이름", "") || "").trim();
        if (!n){ gs.selectedIndex = 0; fillPar(); fillAfter(); return; }
        var o = document.createElement("option"); o.textContent = n; gs.insertBefore(o, gs.lastChild); gs.value = n;
      }
      fillPar(); fillAfter();
    });
    ps.addEventListener("change", function(){ fillAfter(); });
    fillPar(cur && cur.parent); fillAfter(cur && cur.after);
    return function(){ return { grp: gs.value, parent: ps.value || null, after: af.value }; };
  }
  function orderWith(list, id, pos){
    var d = normalizeDraft(list.map(function(p){ return { id: p.id, grp: p.grp, parent: p.parent || null }; }));
    var me2 = d.filter(function(x){ return x.id === id; })[0] || { id: id }, kids = d.filter(function(x){ return x.parent === id; });
    d = d.filter(function(x){ return x.id !== id && x.parent !== id; });
    me2.grp = pos.grp; me2.parent = pos.parent || null; kids.forEach(function(k){ k.grp = pos.grp; });
    var sibs = d.filter(function(x){ return x.grp === pos.grp && (x.parent || null) === me2.parent; }), idx;
    if (pos.after === "__first" || !sibs.length){
      if (sibs.length) idx = d.indexOf(sibs[0]);
      else if (me2.parent){ idx = d.findIndex(function(x){ return x.id === me2.parent; }) + 1; }
      else { var last = -1; d.forEach(function(x, i){ if (x.grp === pos.grp) last = i; }); idx = last < 0 ? d.length : last + 1; }
    } else {
      idx = d.findIndex(function(x){ return x.id === pos.after; });
      idx = idx < 0 ? d.length : idx + 1;
      while (idx < d.length && d[idx].parent && d[idx].parent === pos.after) idx++;
    }
    d.splice.apply(d, [idx, 0, me2].concat(kids));
    return d;
  }
  function menuLabel(c){ var m = c.menus.filter(function(x){ return x[0] === "manual"; })[0]; return m ? m[1] : c.name + " 매뉴얼"; }
  function tocSide(c, key, list, page){
    var groups = groupNames(list), ed = can(key, "edit");
    if (tocEditing && ed){
      var d = tocDraft, dg = groupNames(d);
      return '<aside class="side toc-edit"><div class="side-title">목차 편집</div><p class="hint" style="font-size:12px;padding:0 10px">↑↓ 순서, → 하위 목차로 넣기, ← 꺼내기, ✎ 이름 바꾸기. 다 바꾼 뒤 저장하세요.</p>' + dg.map(function(g, gi){
        var items = d.filter(function(x){ return x.grp === g; });
        return '<div class="te-g"><div class="te-gh"><b>' + esc(g) + '</b><span><button class="ib" data-gu="' + gi + '" title="그룹 위로"' + (gi ? "" : " disabled") + '>↑</button><button class="ib" data-gd="' + gi + '" title="그룹 아래로"' + (gi < dg.length - 1 ? "" : " disabled") + '>↓</button><button class="ib" data-gr="' + gi + '" title="그룹 이름 바꾸기">✎</button></span></div>' +
          items.map(function(x){
            var sibs = items.filter(function(y){ return (y.parent || null) === (x.parent || null); }), si = sibs.indexOf(x);
            var dep = tocDepth(d, x), canIn = si > 0 && dep + 1 + tocHeight(d, x) <= 2;
            return '<div class="te-p' + (x.parent ? " sub" : "") + (dep >= 2 ? " sub2" : "") + '"><span class="t">' + esc(x.title) + '</span><span class="ctl">' +
              '<button class="ib" data-pu="' + esc(x.id) + '" title="위로"' + (si > 0 ? "" : " disabled") + '>↑</button><button class="ib" data-pd="' + esc(x.id) + '" title="아래로"' + (si < sibs.length - 1 ? "" : " disabled") + '>↓</button>' +
              '<button class="ib" data-pin="' + esc(x.id) + '" title="바로 위 문서의 하위 목차로"' + (canIn ? "" : " disabled") + '>→</button><button class="ib" data-pout="' + esc(x.id) + '" title="하위 목차에서 꺼내기"' + (x.parent ? "" : " disabled") + '>←</button>' +
              '<button class="ib" data-pr="' + esc(x.id) + '" title="목차 이름 바꾸기">✎</button>' +
              (x.parent ? '' : '<select data-pg="' + esc(x.id) + '" title="그룹 옮기기">' + dg.map(function(n){ return '<option' + (n === g ? " selected" : "") + '>' + esc(n) + '</option>'; }).join("") + '<option value="__new">+ 새 그룹…</option></select>') + '</span></div>';
          }).join("") + '</div>';
      }).join("") + '<div style="display:flex;gap:6px;padding:12px 10px"><button class="btn sm ghost" id="teNo">취소</button><button class="btn sm primary" id="teOk">저장</button></div></aside>';
    }
    return '<aside class="side"><div class="side-title">' + esc(menuLabel(c)) + '</div>' + groups.map(function(g){
      var inG = list.filter(function(p){ return p.grp === g; });
      var open = inG.some(function(p){ return p.id === page.id; }) || g === groups[0];
      function a(p, cls){ return '<a href="#/c/' + c.id + '/manual/' + encodeURIComponent(p.id) + '" class="' + cls + (p.id === page.id ? " on" : "") + '">' + esc(p.title) + '</a>'; }
      return '<div class="grp' + (open ? " open" : "") + '"><button class="grp-h" type="button">' + esc(g) + '<span class="chev">▶</span></button><ul>' +
        inG.filter(function(p){ return !p.parent; }).map(function(p){
          var kids = inG.filter(function(k){ return k.parent === p.id; });
          return '<li>' + a(p, "") + (kids.length ? '<ul class="sub">' + kids.map(function(k){ var gk = inG.filter(function(z){ return z.parent === k.id; });
            return '<li>' + a(k, "toc-sub") + (gk.length ? '<ul class="sub sub2">' + gk.map(function(z){ return '<li>' + a(z, "toc-sub toc-sub2") + '</li>'; }).join("") + '</ul>' : '') + '</li>'; }).join("") + '</ul>' : '') + '</li>';
        }).join("") + '</ul></div>';
    }).join("") + '<div style="padding:12px 10px;display:flex;gap:6px;flex-wrap:wrap">' + (ed ? '<button class="btn sm" id="tocEdit">↕ 목차 편집</button>' : '') + (can(key, "manage") ? '<button class="btn sm" id="pgAdd">+ 문서 추가</button>' : '') + '</div></aside>';
  }
  function wireTocEdit(c, key, page){
    var host = $("#cw");
    function re(){ tocDraft = normalizeDraft(tocDraft); renderManual(c, key, page.id); }
    function item(id){ return tocDraft.filter(function(x){ return x.id === id; })[0]; }
    function swap(id, dir){
      var d = tocDraft, x = item(id), sibs = d.filter(function(y){ return y.grp === x.grp && (y.parent || null) === (x.parent || null); }), i = sibs.indexOf(x), o = sibs[i + dir];
      if (!o) return; var a = d.indexOf(x), b = d.indexOf(o); d[a] = o; d[b] = x; re();
    }
    function moveGroup(gi, dir){
      var gs = groupNames(tocDraft), a = gs[gi], b = gs[gi + dir]; if (!b) return; gs[gi] = b; gs[gi + dir] = a;
      var out = []; gs.forEach(function(n){ tocDraft.forEach(function(x){ if (x.grp === n) out.push(x); }); }); tocDraft = out; renderManual(c, key, page.id);
    }
    $all("[data-pu]", host).forEach(function(b){ b.onclick = function(){ swap(b.dataset.pu, -1); }; });
    $all("[data-pd]", host).forEach(function(b){ b.onclick = function(){ swap(b.dataset.pd, 1); }; });
    $all("[data-pin]", host).forEach(function(b){ b.onclick = function(){
      var x = item(b.dataset.pin), sibs = tocDraft.filter(function(y){ return y.grp === x.grp && (y.parent || null) === (x.parent || null); }), prev = sibs[sibs.indexOf(x) - 1]; if (!prev) return;
      x.parent = prev.id; tocDraft.splice(tocDraft.indexOf(x), 1); var last = tocDraft.indexOf(prev); tocDraft.forEach(function(y, i){ if (y.parent === prev.id) last = i; }); tocDraft.splice(last + 1, 0, x); re(); }; });
    $all("[data-pout]", host).forEach(function(b){ b.onclick = function(){
      var x = item(b.dataset.pout), par = x.parent, pp = item(par); x.parent = pp && pp.parent ? pp.parent : null; tocDraft.splice(tocDraft.indexOf(x), 1);
      var last = tocDraft.findIndex(function(y){ return y.id === par; }); tocDraft.forEach(function(y, i){ if (y.parent === par) last = i; }); tocDraft.splice(last + 1, 0, x); re(); }; });
    $all("[data-pr]", host).forEach(function(b){ b.onclick = function(){ var x = item(b.dataset.pr), n = (window.prompt("목차 이름", x.title) || "").trim(); if (!n || n === x.title) return; x.title = n; re(); }; });
    $all("[data-gu]", host).forEach(function(b){ b.onclick = function(){ moveGroup(+b.dataset.gu, -1); }; });
    $all("[data-gd]", host).forEach(function(b){ b.onclick = function(){ moveGroup(+b.dataset.gd, 1); }; });
    $all("[data-gr]", host).forEach(function(b){ b.onclick = function(){
      var old = groupNames(tocDraft)[+b.dataset.gr], n = (window.prompt("그룹 이름", old) || "").trim(); if (!n || n === old) return;
      tocDraft.forEach(function(x){ if (x.grp === old) x.grp = n; }); re(); }; });
    $all("[data-pg]", host).forEach(function(s){ s.onchange = function(){
      var x = item(s.dataset.pg), v = s.value;
      if (v === "__new"){ v = (window.prompt("새 그룹 이름", "") || "").trim(); if (!v){ re(); return; } }
      var moving = [x]; (function addK(id){ tocDraft.forEach(function(y){ if (y.parent === id){ moving.push(y); addK(y.id); } }); })(x.id);
      tocDraft = tocDraft.filter(function(y){ return moving.indexOf(y) < 0; }); moving.forEach(function(y){ y.grp = v; });
      var last = -1; tocDraft.forEach(function(y, i){ if (y.grp === v) last = i; }); tocDraft.splice.apply(tocDraft, [last < 0 ? tocDraft.length : last + 1, 0].concat(moving)); re(); }; });
    $("#teNo").onclick = function(){ tocEditing = false; tocDraft = null; renderManual(c, key, page.id); };
    $("#teOk").onclick = async function(){ var ok = await saveOrder(tocDraft); if (!ok) return; tocEditing = false; tocDraft = null; toast("목차를 저장했습니다."); renderManual(c, key, page.id); };
  }
  async function renderManual(c, key, pid){
    var host = $("#cw"), pages = flatPages(manualPages(c));
    if (!pages.length){ host.innerHTML = '<div class="cat-main"><p class="hint">등록된 매뉴얼이 없습니다.</p>' + (can(key, "manage") ? '<button class="btn sm" id="pgAdd">+ 문서 추가</button>' : '') + '</div>'; if ($("#pgAdd")) $("#pgAdd").onclick = function(){ addPage(c, pages, "업무 개요"); }; return; }
    var page = pages.filter(function(p){ return p.id === pid; })[0] || pages[0];
    var parent = page.parent ? pages.filter(function(p){ return p.id === page.parent; })[0] : null;
    host.innerHTML = tocSide(c, key, pages, page) + '<div class="cat-main"><div class="doc-wrap"><article class="doc" id="docA"><p class="hint">불러오는 중…</p></article><nav class="toc-r" id="tocR"></nav></div></div>';
    $all(".grp-h", host).forEach(function(b){ b.onclick = function(){ b.parentNode.classList.toggle("open"); }; });
    if ($("#pgAdd")) $("#pgAdd").onclick = function(){ addPage(c, pages, page.grp, page.parent || page.id); };
    if ($("#tocEdit")) $("#tocEdit").onclick = function(){ tocEditing = true; tocDraft = pages.map(function(p){ return { id: p.id, grp: p.grp, parent: p.parent || null, title: p.title }; }); renderManual(c, key, page.id); };
    if (tocEditing && $("#teOk")) wireTocEdit(c, key, page);
    if (page.body_html == null){
      var r = await sb.from("portal_pages").select("body_html").eq("id", page.id).maybeSingle();
      page.body_html = (r.data && r.data.body_html) || "";
    }
    if (!$("#docA")) return;
    var idx = pages.indexOf(page), prev = pages[idx - 1], next = pages[idx + 1];
    var kids = pages.filter(function(p){ return p.parent === page.id; });
    var art = $("#docA"), ed = can(key, "edit");
    var crumb = esc(c.name) + ' › ' + esc(menuLabel(c)) + ' › ' + esc(page.grp) + (parent ? ' › <a href="#/c/' + c.id + '/manual/' + encodeURIComponent(parent.id) + '">' + esc(parent.title) + '</a>' : '');
    if (manualEditing && ed){
      var sibs = pages.filter(function(p){ return p.grp === page.grp && (p.parent || null) === (page.parent || null); }), si = sibs.indexOf(page);
      var cur = { parent: page.parent || null, after: si > 0 ? sibs[si - 1].id : "__first" };
      art.innerHTML = '<div class="crumb">' + crumb + ' · 편집 중</div>' + editorBar() + posControls(pages, page.grp) +
        '<p class="ed-hint">제목·요약·본문을 화면에서 바로 고칩니다. 제목을 바꾸면 목차 이름도 바뀝니다. 「링크」로 포털 안 다른 메뉴·문서도 연결할 수 있습니다.</p>' +
        '<h1 id="edTitle" contenteditable="true">' + esc(page.title) + '</h1><p class="lead" id="edLead" contenteditable="true">' + esc(page.lead || "") + '</p>' +
        '<div id="edBody" class="body" contenteditable="true">' + cleanHtml(page.body_html) + '</div><textarea id="edHtml" class="ed-html" style="display:none"></textarea>' +
        '<div class="modal-actions" style="margin-top:24px">' + (can(key, "manage") ? '<button class="btn danger" id="pgDel" style="margin-right:auto">문서 삭제</button>' : '') + '<button class="btn ghost" id="pgNo">취소</button><button class="btn primary" id="pgOk">저장</button></div>';
      var getPos = wirePos(art, pages, page, cur);
      var st = wireEditor(art, function(){ window.__editDirty = true; });
      [$("#edTitle"), $("#edLead")].forEach(function(x){ x.addEventListener("input", function(){ st.dirty = true; window.__editDirty = true; }); x.addEventListener("keydown", function(e){ if (e.key === "Enter") e.preventDefault(); }); });
      $("#pgNo").onclick = function(){ if (st.dirty && !confirm("수정한 내용을 저장하지 않고 닫을까요?")) return; manualEditing = false; window.__editDirty = false; renderManual(c, key, page.id); };
      $("#pgOk").onclick = async function(){
        var upd = { title: $("#edTitle").textContent.trim() || page.title, lead: $("#edLead").textContent.trim(), body_html: st.getHtml(), updated_by: me.email, updated_at: new Date().toISOString() };
        var x = await sb.from("portal_pages").update(upd).eq("id", page.id).select("id");
        if (x.error || !x.data || !x.data.length){ alert("저장하지 못했습니다: " + errMsg(x)); return; }
        var pgB = { title: page.title, lead: page.lead, body_html: page.body_html };
        Object.assign(page, upd);
        var pos = getPos();
        if (pos.grp !== page.grp || (pos.parent || null) !== (page.parent || null) || pos.after !== cur.after){ if (!(await saveOrder(orderWith(pages, page.id, pos)))) return; }
        logChange("pages", "edit", page.title, pgB, { title: upd.title, lead: upd.lead, body_html: upd.body_html }, { keysFromAfter: true }); manualEditing = false; window.__editDirty = false; toast("매뉴얼을 저장했습니다."); renderManual(c, key, page.id);
      };
      if ($("#pgDel")) $("#pgDel").onclick = async function(){
        if (kids.length){ alert("하위 목차(" + kids.length + "개)가 있는 문서는 삭제할 수 없습니다. 하위 문서를 먼저 옮기거나 삭제하세요."); return; }
        if (!confirm("'" + page.title + "' 문서를 삭제할까요? 되돌릴 수 없습니다.")) return;
        var x = await sb.from("portal_pages").delete().eq("id", page.id).select("id");
        if (x.error || !x.data || !x.data.length){ alert("삭제하지 못했습니다: " + errMsg(x)); return; }
        S.pages = S.pages.filter(function(p){ return p.id !== page.id; }); manualEditing = false; window.__editDirty = false; location.hash = "#/c/" + c.id + "/manual";
      };
      return;
    }
    art.innerHTML = '<div class="crumb">' + crumb + '</div><h1>' + esc(page.title) + '</h1>' +
      (page.lead ? '<p class="lead">' + esc(page.lead) + '</p>' : '') +
      '<div class="meta-line"><span class="tag b">' + esc(page.grp) + '</span>' + (page.updated_by ? '<span class="hint" style="font-size:12px">최종 수정 ' + esc(String(page.updated_at || "").slice(0, 10)) + ' · ' + esc(page.updated_by) + '</span>' : '') +
      (ed ? '<button class="btn sm" id="pgEdit" style="margin-left:auto">✎ 이 문서 수정</button>' : '') + '</div>' +
      '<div class="body">' + cleanHtml(page.body_html) + '</div>' +
      (kids.length ? '<div class="kid-cards"><h3>하위 목차</h3>' + kids.map(function(k){ return '<a href="#/c/' + c.id + '/manual/' + encodeURIComponent(k.id) + '"><b>' + esc(k.title) + '</b>' + (k.lead ? '<span>' + esc(k.lead) + '</span>' : '') + '</a>'; }).join("") + '</div>' : '') +
      '<div class="pn">' + (prev ? '<a href="#/c/' + c.id + '/manual/' + encodeURIComponent(prev.id) + '"><small>이전</small>' + esc(prev.title) + '</a>' : '<span></span>') +
      (next ? '<a class="nx" href="#/c/' + c.id + '/manual/' + encodeURIComponent(next.id) + '"><small>다음</small>' + esc(next.title) + '</a>' : '') + '</div>';
    if ($("#pgEdit")) $("#pgEdit").onclick = function(){ manualEditing = true; tocEditing = false; renderManual(c, key, page.id); };
    $all(".body a", art).forEach(function(a){ var h = a.getAttribute("href") || ""; if (/^https?:/.test(h)){ a.target = "_blank"; a.rel = "noopener"; } else if (h.indexOf("#/") === 0) a.classList.add("in-link"); });
    buildToc(art);
    window.scrollTo(0, 0);
  }
  function buildToc(root){
    var host = $("#tocR"); if (!host) return;
    var hs = $all(".body h2", root); if (hs.length < 2){ host.innerHTML = ""; return; }
    hs.forEach(function(h, i){ h.id = "s" + (i + 1); });
    host.innerHTML = '<h4>이 문서의 목차</h4>' + hs.map(function(h){ return '<a data-to="' + h.id + '">' + esc(h.textContent) + '</a>'; }).join("");
    $all("a", host).forEach(function(a){ a.onclick = function(){ var t = document.getElementById(a.dataset.to); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" }); }; });
    var links = $all("a", host);
    window.onscroll = function(){ var y = window.scrollY + 120, cur = 0; hs.forEach(function(h, i){ if (h.offsetTop <= y) cur = i; }); links.forEach(function(l, i){ l.classList.toggle("on", i === cur); }); };
  }
  function addPage(c, pages, curGrp, curParent){
    var base = pages.length ? pages : [{ grp: curGrp || "업무 개요", id: "", title: "" }];
    var m = showModal('<h3>문서 추가</h3><form class="f" id="af"><label class="full">문서 제목(목차 이름)<input name="title" required></label><div class="full">' + posControls(base, curGrp || base[0].grp) + '</div>' +
      '<div class="form-actions"><button type="button" class="btn ghost" id="aNo">취소</button><button class="btn primary">만들기</button></div></form>', "mid");
    var getPos = wirePos(m, pages, null, { parent: curParent && pages.some(function(p){ return p.id === curParent && !p.parent; }) ? curParent : null, after: "" });
    $("#aNo", m).onclick = closeModal;
    $("#af", m).addEventListener("submit", async function(e){
      e.preventDefault(); var fd = new FormData(e.target), pos = getPos();
      var rec = { id: c.id + "-" + Date.now().toString(36), cat: c.id, menu: "manual", grp: pos.grp, grp_sort: 999, sort: 999, parent: pos.parent || null, title: String(fd.get("title")).trim(), lead: "", body_html: "<h2>개요</h2><p>내용을 입력하세요.</p>", updated_by: me.email };
      var x = await sb.from("portal_pages").insert(rec).select("id,cat,menu,grp,grp_sort,sort,parent,title,lead,updated_at,updated_by");
      if (x.error || !x.data || !x.data.length){ alert("만들지 못했습니다: " + errMsg(x)); return; }
      var np = x.data[0]; np.body_html = rec.body_html; S.pages.push(np);
      await saveOrder(orderWith(pages.concat([np]), np.id, pos));
      closeModal(); manualEditing = true; location.hash = "#/c/" + c.id + "/manual/" + encodeURIComponent(np.id);
    });
  }
  /* ---------- link picker (internal menus/documents or external URL) ---------- */
  function portalTargets(){
    var t = [["업무포털 홈", "#/"]];
    if (can("home.faq", "read")) t.push(["FAQ", "#/faq"]);
    CATS.forEach(function(c){ if (c.link) return; c.menus.forEach(function(m){ t.push([c.name + " › " + m[1], "#/c/" + c.id + "/" + m[0]]); }); });
    t.push(["근태 › 근무형태 현황 › 예외 이력", "#/c/att/worktypes/exceptions"]);
    VIOL_TABS.forEach(function(v){ t.push(["근태 › 근태 위반자 관리 › " + v[1], "#/c/att/violations/" + v[0]]); });
    var docs = S.pages.slice().sort(function(a, b){ return a.grp_sort - b.grp_sort || a.sort - b.sort; }).map(function(p){ var c = catById(p.cat); return [(c ? c.name : p.cat) + " 매뉴얼 › " + p.grp + " › " + p.title, "#/c/" + p.cat + "/manual/" + p.id]; });
    return { menus: t, docs: docs };
  }
  function linkPicker(onPick){
    var old = document.getElementById("linkPop"); if (old) old.remove();
    var t = portalTargets();
    var el = document.createElement("div"); el.id = "linkPop"; el.className = "modal-backdrop"; el.style.zIndex = 160;
    el.innerHTML = '<div class="modal mid"><h3>링크 넣기</h3><p class="hint">포털 안의 메뉴·문서를 고르거나, 외부 주소를 입력하세요.</p>' +
      '<label class="hint" style="font-size:12.5px">포털 안 메뉴·문서</label><select id="lpIn"><option value="">선택하세요</option><optgroup label="메뉴">' +
      t.menus.map(function(x){ return '<option value="' + esc(x[1]) + '">' + esc(x[0]) + '</option>'; }).join("") + '</optgroup><optgroup label="매뉴얼 문서">' +
      t.docs.map(function(x){ return '<option value="' + esc(x[1]) + '">' + esc(x[0]) + '</option>'; }).join("") + '</optgroup></select>' +
      '<label class="hint" style="font-size:12.5px">또는 외부 주소</label><input id="lpUrl" placeholder="https://"><div class="modal-actions"><button class="btn ghost" id="lpNo">취소</button><button class="btn primary" id="lpOk">넣기</button></div></div>';
    document.body.appendChild(el);
    $("#lpNo", el).onclick = function(){ el.remove(); };
    $("#lpOk", el).onclick = function(){ var v = $("#lpIn", el).value || $("#lpUrl", el).value.trim(); el.remove(); if (v && v !== "https://") onPick(v); };
  }

  /* ---------- shared record helpers ---------- */
  var STEP = ["-", "안내", "계획서 제출", "면담", "경고", "견책 검토", "인사위원회 검토"];
  function lateStep(n){ n = +n || 0; return n <= 0 ? 0 : n <= 4 ? 1 : n <= 9 ? 2 : 3; }
  function shortStep(h){ h = +h || 0; return h <= 0 ? 0 : h < 1 ? 1 : h < 16 ? 2 : h < 40 ? 3 : 4; }
  // v49: 지각·미달 단계를 따로 계산. 같은 해 이전 분기(제외 아님)에도 지각이 있었으면, 이번 분기 지각 기준이 「안내」일 때 「계획서 제출」로 상향
  function setN(v){ return v != null && v !== ""; }
  function lateRepeat(d){ var y = String(d.quarter || "").slice(0, 4); if (!y || !(+d.late > 0)) return false;
    return (S.recs["att.violations"] || []).some(function(x){ var e = x.data; return e.name === d.name && !e.exclude && (+e.late || 0) > 0 && String(e.quarter || "").slice(0, 4) === y && String(e.quarter) < d.quarter; }); }
  function lateUp(d){ return !setN(d.late_step) && lateStep(d.late) === 1 && lateRepeat(d); }
  function lateStepOf(d){ return setN(d.late_step) ? +d.late_step : lateUp(d) ? 2 : lateStep(d.late); }
  function shortStepOf(d){ return setN(d.short_step) ? +d.short_step : shortStep(d.short_h); }
  function baseStep(d){ return Math.max(lateStepOf(d), shortStepOf(d)); }
  function appliedStep(d){ return setN(d.step) ? +d.step : baseStep(d); }
  function stepBadge(i){ var cls = i <= 0 ? "neutral" : i === 1 ? "info" : i === 2 ? "warn" : "danger"; return '<span class="badge ' + cls + '">' + STEP[i] + '</span>'; }
  function actor(d, step){
    var rk = d.rank || "팀원";
    if (step === 3) return rk === "팀원" ? "1차 상위 직책자 면담" : "근태 담당자 면담";
    if (step >= 4) return rk === "팀원" ? "HR 파트장" : rk === "팀장" ? "HR 팀장" : "HR 실장";
    return step ? "HRM팀(근태 담당)" : "";
  }
  function prevQuarter(q){ var m = /^(\d{4})-(\d)Q$/.exec(q || ""); if (!m) return ""; var y = +m[1], n = +m[2] - 1; if (n < 1){ n = 4; y--; } return y + "-" + n + "Q"; }
  function curQuarter(){ var d = new Date(); return d.getFullYear() + "-" + (Math.floor(d.getMonth() / 3) + 1) + "Q"; }
  function qMonths(q){ var m = /^(\d{4})-(\d)Q$/.exec(q || ""); if (!m) return []; var s = (+m[2] - 1) * 3 + 1; return [[+m[1], s], [+m[1], s + 1], [+m[1], s + 2]]; }
  function qLabel(q){ var m = /^(\d{4})-(\d)Q$/.exec(q || ""); return m ? m[1] + "년 " + m[2] + "분기" : q; }
  function quarterOf(y, mo){ return y + "-" + (Math.floor((mo - 1) / 3) + 1) + "Q"; }
  function hm(h){ var t = Math.round((+h || 0) * 60), s = t < 0 ? "-" : ""; t = Math.abs(t); return s + Math.floor(t / 60) + "시간 " + (t % 60) + "분"; }
  function exEnd(d){ if (d.end || d.list !== "exception") return d.end || ""; var s = [d.content, d.tags].join(" "), m = /(\d{4})[.\-\/]\s?(\d{1,2})[.\-\/]\s?(\d{1,2})\.?\s*[~∼～\-–]\s*(?:(\d{4})[.\-\/]\s?)?(\d{1,2})[.\-\/]\s?(\d{1,2})/.exec(s);
    if (!m) return ""; var y = m[4] || m[1], e = y + "-" + pad(+m[5]) + "-" + pad(+m[6]); if (!m[4] && e < m[1] + "-" + pad(+m[2]) + "-" + pad(+m[3])) e = (+y + 1) + e.slice(4); return e; }
  function rtTag(d){ return d && d.retired && d.retired.at ? ' <span class="badge neutral" title="인원 현황 퇴직일(' + esc(d.retired.at) + ') 기준으로 적용 종료일을 자동 입력' + (d.retired.end_orig ? " · 원래 종료일 " + esc(d.retired.end_orig) : "") + '">퇴직 ' + esc(d.retired.at) + '</span>' : ""; }
  function wtStatus(d){ var t = todayStr(), en = exEnd(d); if (d.prior) return "입사 전"; if (d.ended) return "종료"; if (d.retired && d.retired.at && d.start && d.start > d.retired.at) return "종료"; if (en && en < t) return "종료"; if (d.start && d.start > t) return "예정"; return "적용 중"; }
  function linkify(s){ if (!s) return ""; s = String(s); return /^https?:\/\//.test(s) ? '<a href="' + esc(s) + '" target="_blank" rel="noopener">문서 열기 ↗</a>' : esc(s); }
  async function loadRecs(cat, menu){
    var key = cat + "." + menu;
    if (S.recs[key]) return S.recs[key];
    var out = [], from = 0;
    while (true){ var r = await sb.from("portal_records").select("*").eq("cat", cat).eq("menu", menu).order("created_at").order("id").range(from, from + 999);
      if (r.error) throw r.error; out = out.concat(r.data || []); if (!r.data || r.data.length < 1000) break; from += 1000; }
    S.recs[key] = out; return S.recs[key];
  }
  var REC_DEF = {
    worktypes: { menu: "worktypes", list: "worktype", title: "근무형태 현황", noun: "근무형태",
      fields: [["type", "구분", "multi", ["모바일 출퇴근", "단시간근로자", "근로시간 단축자", "고정근무자", "재택근무 예외자", "출퇴근 체크 예외자"]], ["target", "이름", "text"], ["gender", "성별", "select", ["", "여", "남"]], ["org", "소속", "text"], ["team", "팀", "text"],
        ["start", "적용 시작", "date"], ["end", "적용 종료", "date"], ["scheme", "근무제", "select", ["선택적 근로시간제", "고정근무제"]], ["weekly_hours", "1주 소정근로시간", "number"], ["sched", "고정근무 출퇴근 시각(요일별)", "sched"], ["tags", "태그", "text", "쉼표로 구분"], ["basis", "요청자·근거", "text"],
        ["short_reason", "단축 사유", "select", ["육아기", "임신기", "가족돌봄"]], ["prior", "입사 전 사용(타사)", "select", ["입사 전(타사)"]], ["birth", "자녀 생년월일", "date"], ["due_date", "출산 예정일", "date"], ["multi", "다태아", "select", ["쌍둥이", "세쌍둥이 이상"]], ["child_name", "자녀 호칭(선택)", "text", "태명·이름"], ["family", "돌봄 대상 가족", "text", "예: 부(父), 배우자"],
        ["content", "세부 내용", "textarea"]] },
    exceptions: { menu: "worktypes", list: "exception", title: "예외 이력", noun: "예외 이력",
      fields: [["type", "구분", "select", ["새벽·야간근무", "시간외근로 예외", "근무결과신청 예외", "재택·외근", "기타"]], ["target", "대상(성명·조직)", "text"], ["org", "소속", "text"], ["team", "팀", "text"],
        ["start", "적용일(시작)", "date"], ["end", "적용 종료일(기간이면 입력 · 지나면 자동 종료)", "date"], ["tags", "태그", "text", "쉼표로 구분"], ["basis", "요청자·근거", "text"], ["content", "세부 내용", "textarea"]] },
    violations: { menu: "violations", title: "조치 대상", noun: "조치 대상",
      fields: [["quarter", "분기", "text", "예: 2026-3Q"], ["name", "성명", "text"], ["dept", "소속", "text"], ["rank", "구분", "select", ["팀원", "팀장", "실장 이상"]], ["email", "이메일", "text"],
        ["late", "지각(회)", "number"], ["short_h", "미달(시간)", "number"], ["missing", "출퇴근 누락(회)", "number"], ["late_step", "지각 단계", "stepsel"], ["short_step", "미달 단계", "stepsel"], ["step", "적용 단계", "stepsel"],
        ["status", "진행 상태", "select", ["대상 확인", "안내 발송", "소명·정정 중", "정정 완료(제외)", "계획서 제출", "면담 완료", "경고", "종결"]],
        ["exclude", "조치 포함 여부", "exsel"], ["exclude_reason", "제외 사유", "text"],
        ["due", "소명 기한", "date"], ["doc", "계획서·문서", "text", "문서번호 또는 링크"], ["note", "비고", "textarea"]] }
  };
  function openRecord(c, defKey, x, after, init){
    var def = REC_DEF[defKey], key = c.id + "." + def.menu, isNew = !x;
    var d = x ? Object.assign({}, x.data) : Object.assign(defKey === "violations" ? { quarter: violQ || curQuarter(), rank: "팀원", status: "대상 확인" } : {}, init || {});
    var m = showModal('<h3>' + esc(def.title) + ' · ' + (isNew ? "추가" : "수정") + '</h3>' + (defKey === "violations" ? '<p class="hint">지각 단계·미달 단계를 비워 두면 운영 기준으로 자동 계산합니다(같은 해 이전 분기에도 지각이 있으면 지각 「안내」→「계획서 제출」로 상향). 적용 단계를 비워 두면 둘 중 높은 단계가 적용됩니다.</p>' : '') +
      '<form class="f" id="rf">' + def.fields.map(function(f){
        var v = d[f[0]] == null ? "" : d[f[0]];
        if (f[2] === "multi"){ var cur = String(v || "").split(",").map(function(s){ return s.trim(); }); return '<div class="full"><div class="hint" style="font-size:12.5px;font-weight:600;margin-bottom:6px">' + f[1] + ' (여러 개 선택 가능)</div><div class="type-picks">' + f[3].map(function(o){ return '<label><input type="checkbox" name="' + f[0] + '" value="' + esc(o) + '"' + (cur.indexOf(o) >= 0 ? " checked" : "") + '>' + esc(o) + '</label>'; }).join("") + '</div></div>'; }
        if (f[2] === "select") return '<label>' + f[1] + '<select name="' + f[0] + '"><option value=""></option>' + f[3].map(function(o){ return '<option' + (o === v ? " selected" : "") + '>' + esc(o) + '</option>'; }).join("") + (v && f[3].indexOf(v) < 0 ? '<option selected>' + esc(v) + '</option>' : '') + '</select></label>';
        if (f[2] === "stepsel") return '<label>' + f[1] + '<select name="' + f[0] + '"><option value="">' + (f[0] === "step" ? "자동(지각·미달 중 높은 단계)" : "자동(규칙)") + '</option>' + STEP.map(function(s, i){ return i ? '<option value="' + i + '"' + (String(v) === String(i) ? " selected" : "") + '>' + s + '</option>' : ''; }).join("") + '</select></label>';
        if (f[2] === "exsel") return '<label>' + f[1] + '<select name="exclude"><option value="">포함</option><option value="1"' + (v ? " selected" : "") + '>제외</option></select></label>';
        if (f[2] === "sched") return schedField(f, v);
        if (f[2] === "textarea") return '<label class="full">' + f[1] + '<textarea name="' + f[0] + '" rows="4">' + esc(v) + '</textarea></label>';
        if (f[2] === "caselinks"){ var ids = Array.isArray(v) ? v : String(v || "").split(",").filter(Boolean);
          return '<div class="full"><div class="hint" style="font-size:12.5px;font-weight:600;margin-bottom:4px">' + f[1] + ' <span style="font-weight:500">(여러 개 선택 가능)</span></div><div class="cl-pick" data-self="' + (x ? x.id : "") + '"><input type="hidden" name="' + f[0] + '" value="' + esc(ids.join(",")) + '"><button type="button" class="cl-btn">사건 선택 ▾</button><div class="cl-chips"></div><div class="cl-pop" hidden><input type="search" class="cl-q" placeholder="사건명 · 피신고인 · 사업부 검색"><div class="cl-list"></div></div></div></div>'; }
        if (f[2] === "caseref"){ var cs = (S.recs["case.cases"] || []).slice().sort(function(a, b){ return String(b.data.start || "").localeCompare(String(a.data.start || "")); });
          return '<label class="full">' + f[1] + ' <span class="hint" style="font-weight:500">사건명·피신고인·사업부로 검색해 고르면 사건 현황과 연결됩니다' + (cs.length ? '' : ' (사건 현황을 볼 권한이 없거나 등록된 사건이 없어 직접 입력만 됩니다)') + '</span><input name="' + f[0] + '" list="caseRefList" value="' + esc(v) + '" placeholder="사건 검색" autocomplete="off"><datalist id="caseRefList">' +
            cs.map(function(x){ var e = x.data; return '<option value="' + esc(caseRefLabel(x)) + '">' + esc([e.type, e.accused ? "피신고인 " + e.accused : "", e.org, e.status].filter(Boolean).join(" · ")) + '</option>'; }).join("") + '</datalist></label>'; }
        return '<label>' + f[1] + '<input name="' + f[0] + '" type="' + (f[2] === "number" ? "number\" step=\"0.01" : f[2]) + '" value="' + esc(v) + '"' + (f[3] && typeof f[3] === "string" ? ' placeholder="' + esc(f[3]) + '"' : '') + '></label>';
      }).join("") +
      '<div class="form-actions">' + (!isNew && can(key, "edit") ? '<button type="button" class="btn danger" id="rDel" style="margin-right:auto">삭제</button>' : '') + '<button type="button" class="btn ghost" id="rNo">취소</button><button class="btn primary">저장</button></div></form>', "wide");
    $("#rNo", m).onclick = closeModal;
    markRequired(m, defKey, d);
    if (defKey === "cases") wireCaseForm(m, x);
    wireStaffPick(m, defKey, x);
    if (defKey === "worktypes") wireWtSched(m);
    if ($("#rDel", m)) $("#rDel", m).onclick = async function(){
      if (!confirm("이 항목을 삭제할까요?")) return;
      var r = await sb.from("portal_records").delete().eq("id", x.id).select("id");
      if (r.error || !r.data || !r.data.length){ alert("삭제하지 못했습니다: " + errMsg(r)); return; }
      S.recs[key] = S.recs[key].filter(function(y){ return y.id !== x.id; }); logChange(key, "delete", d.name || d.target, x.data, {}, { defKey: defKey }); closeModal(); after();
    };
    $("#rf", m).addEventListener("submit", async function(e){
      e.preventDefault(); var fd = new FormData(e.target), data = Object.assign({}, x ? x.data : {});
      def.fields.forEach(function(f){ if (f[2] === "sched"){ var sv = schedObj(fd.get(f[0])); if (sv) data[f[0]] = sv; else delete data[f[0]]; return; } var v = f[2] === "multi" ? fd.getAll(f[0]).join(", ") : fd.get(f[0]); v = v == null ? "" : String(v).trim(); if (f[2] === "number" && v !== "") v = +v; if (f[2] === "exsel") v = v ? true : ""; if (v !== "") data[f[0]] = v; else delete data[f[0]]; });
      if (def.list) data.list = def.list;
      if (defKey === "cases"){ var lk = String(data.linked || "").split(",").filter(Boolean); if (lk.length) data.linked = lk; else delete data.linked; }
      if (defKey === "discipline"){ var hit = data.case_ref ? (S.recs["case.cases"] || []).filter(function(x){ return caseRefLabel(x) === data.case_ref || x.id === data.case_id && (x.data.target || "") === data.case_ref; })[0] : null;
        if (hit){ data.case_id = hit.id; data.case_ref = caseRefLabel(hit); } else delete data.case_id; }
      if (def.fields[0][2] === "multi" && !data[def.fields[0][0]]){ alert(def.fields[0][1] + "을(를) 하나 이상 고르세요."); return; }
      if (defKey === "violations" && data.quarter && !/^\d{4}-[1-4]Q$/.test(data.quarter)){ alert("분기는 2026-3Q 형식으로 입력하세요."); return; }
      if (REQ_FIELDS[defKey] || defKey === "worktypes"){ var miss = missingRequired(def, defKey, data); if (miss.length && !confirm("필수 항목이 비어 있습니다: " + miss.join(", ") + "\n\n그래도 저장할까요?")) return; }
      if (!(await confirmOrgChange(defKey, x, data))) return;
      var recB = x ? x.data : {}, oldChild = x ? { birth: x.data.birth, child_name: x.data.child_name } : {};
      var r = isNew ? await sb.from("portal_records").insert({ cat: c.id, menu: def.menu, data: data, updated_by: me.email }).select("*")
                    : await sb.from("portal_records").update({ data: data, updated_by: me.email, updated_at: new Date().toISOString() }).eq("id", x.id).select("*");
      if (r.error || !r.data || !r.data.length){ alert("저장하지 못했습니다: " + errMsg(r)); return; }
      if (isNew) S.recs[key].push(r.data[0]); else Object.assign(x, r.data[0]);
      logChange(key, isNew ? "add" : "edit", data.name || data.target, recB, data, { defKey: defKey }); closeModal(); toast("저장했습니다.");
      if (REQ_FIELDS[defKey] || defKey === "worktypes"){ try { await propagateChild(isNew ? r.data[0] : x, oldChild); } catch(err){} }
      after();
    });
  }
  // v38: 근무형태 입력 창 — 근무제(선택적/고정) · 요일별 출퇴근 시각
  function schedField(f, v){ var s = schedObj(v);
    return '<div class="full wt-sched"><div class="hint" style="font-size:12.5px;font-weight:600;margin-bottom:6px">' + f[1] + ' <span style="font-weight:400">— 요일마다 출근·퇴근 시각을 넣으세요. 지각은 그날 출근 시각, 의무 근로시간은 (퇴근 − 출근 − 휴게)로 판단합니다.</span></div>' +
      '<input type="hidden" name="' + f[0] + '" value="' + esc(s ? JSON.stringify(s) : "") + '"><div class="sch-rows"></div>' +
      '<div class="rec-tools" style="margin-top:6px"><select class="sch-add"><option value="">+ 요일 추가</option></select><button type="button" class="btn sm ghost sch-same">첫 줄 시각을 모든 요일에</button>' +
      '<label style="display:flex;align-items:center;gap:6px;font-size:12.5px">휴게(분)<input type="number" class="sch-rest" style="width:80px" value="' + (s && s.rest != null ? s.rest : 60) + '"></label><span class="hint sch-sum" style="font-size:12px"></span></div></div>'; }
  function wireWtSched(m){
    var sel = $('#rf select[name="scheme"]', m), box = $(".wt-sched", m); if (!sel || !box) return;
    var hid = $('input[name="sched"]', box), wh = $('#rf [name="weekly_hours"]', m), whLb = wh ? wh.closest("label") : null;
    var s = schedObj(hid.value) || { days: {}, rest: 60 };
    if (!sel.value) sel.value = Object.keys(s.days).length ? "고정근무제" : "선택적 근로시간제";
    if (!Object.keys(s.days).length) [1, 2, 3, 4, 5].forEach(function(d){ s.days[d] = ["09:00", "18:00"]; });
    var ORDER = [1, 2, 3, 4, 5, 6, 0];
    function save(){ s.rest = +$(".sch-rest", box).value || 0; hid.value = sel.value === "고정근무제" ? JSON.stringify(s) : "";
      var wk = schedWeekly(s); $(".sch-sum", box).textContent = "주 " + hhm(wk) + " (휴게 제외)";
      if (wh && sel.value === "고정근무제" && !wh.dataset.touched) wh.value = wk || ""; }
    function draw(){
      $(".sch-rows", box).innerHTML = ORDER.filter(function(d){ return s.days[d]; }).map(function(d){ return '<div class="sch-row" data-d="' + d + '"><b>' + DOW[d] + '</b> 출근 <input type="time" class="si" value="' + esc(s.days[d][0]) + '"> 퇴근 <input type="time" class="so" value="' + esc(s.days[d][1]) + '"><button type="button" class="btn sm ghost sx" title="이 요일 빼기">✕</button></div>'; }).join("") || '<div class="hint">요일을 추가하세요.</div>';
      $(".sch-add", box).innerHTML = '<option value="">+ 요일 추가</option>' + ORDER.filter(function(d){ return !s.days[d]; }).map(function(d){ return '<option value="' + d + '">' + DOW[d] + '요일</option>'; }).join("");
      $all(".sch-row", box).forEach(function(r){ var d = r.dataset.d;
        $(".si", r).onchange = function(e){ s.days[d][0] = e.target.value; save(); }; $(".so", r).onchange = function(e){ s.days[d][1] = e.target.value; save(); };
        $(".sx", r).onclick = function(){ delete s.days[d]; draw(); save(); }; });
    }
    $(".sch-add", box).onchange = function(e){ var d = e.target.value; if (d === "") return; var f = ORDER.filter(function(x){ return s.days[x]; })[0]; s.days[d] = f != null ? s.days[f].slice() : ["09:00", "18:00"]; draw(); save(); };
    $(".sch-same", box).onclick = function(){ var f = ORDER.filter(function(x){ return s.days[x]; })[0]; if (f == null) return; Object.keys(s.days).forEach(function(d){ s.days[d] = s.days[f].slice(); }); draw(); save(); };
    $(".sch-rest", box).oninput = save;
    if (wh){ wh.addEventListener("input", function(){ wh.dataset.touched = "1"; }); if (wh.value) wh.dataset.touched = "1"; }
    function vis(){ var fx = sel.value === "고정근무제"; box.style.display = fx ? "" : "none"; if (whLb){ whLb.childNodes[0].textContent = fx ? "1주 소정근로시간(요일별 시각에서 자동 계산)" : "1주 소정근로시간(선택적 근로시간제 · 기본 40)"; } save(); }
    sel.addEventListener("change", vis); draw(); vis();
  }
  // 사건 입력 창: 유형에 맞는 진행 상태·처리 결과, 연계 사건 선택기
  function wireCaseForm(m, x){
    var tSel = $('#rf select[name="type"]', m), sSel = $('#rf select[name="status"]', m), rSel = $('#rf select[name="result"]', m);
    function fill(sel, opts, label){ if (!sel) return; var cur = sel.value; sel.innerHTML = '<option value="">' + (opts ? "" : "유형을 먼저 고르세요") + '</option>' + (opts || []).map(function(o){ return '<option' + (o === cur ? " selected" : "") + '>' + esc(o) + '</option>'; }).join("") + (cur && (!opts || opts.indexOf(cur) < 0) ? '<option selected>' + esc(cur) + '</option>' : ''); }
    function sync(){ var fl = CASE_FLOW[tSel.value]; fill(sSel, fl && fl.status); fill(rSel, fl && fl.result); }
    if (tSel){ tSel.addEventListener("change", sync); sync(); }
    var box = $(".cl-pick", m); if (!box) return;
    var hid = $('input[type="hidden"]', box), pop = $(".cl-pop", box), self = box.dataset.self, all = (S.recs["case.cases"] || []).filter(function(y){ return y.id !== self; }).sort(function(a, b){ return String(b.data.start || "").localeCompare(String(a.data.start || "")); });
    function ids(){ return hid.value.split(",").filter(Boolean); }
    function lab(y){ var e = y.data; return (e.target || "사건") + " · " + (e.start || "") + " · " + (e.type || "") + (e.org ? " · " + e.org : ""); }
    function chips(){ $(".cl-chips", box).innerHTML = ids().map(function(id){ var y = all.filter(function(z){ return z.id === id; })[0]; return '<span class="cl-chip" data-id="' + id + '">' + esc(y ? lab(y) : "삭제된 사건") + '<button type="button" data-rm>✕</button></span>'; }).join("");
      $all("[data-rm]", box).forEach(function(b){ b.onclick = function(){ hid.value = ids().filter(function(i){ return i !== b.parentNode.dataset.id; }).join(","); chips(); list(); }; });
      $(".cl-btn", box).textContent = ids().length ? "사건 선택 ▾ (" + ids().length + "건)" : "사건 선택 ▾"; }
    function list(){ var q = $(".cl-q", box).value.trim(), cur = ids();
      var l = all.filter(function(y){ var e = y.data; return !q || [e.target, e.accused, e.org, e.type, e.victim].join(" ").indexOf(q) >= 0; });
      $(".cl-list", box).innerHTML = l.length ? l.map(function(y){ return '<label><input type="checkbox" value="' + y.id + '"' + (cur.indexOf(y.id) >= 0 ? " checked" : "") + '><span>' + esc(lab(y)) + (y.data.accused ? ' <small>피신고인 ' + esc(y.data.accused) + '</small>' : '') + '</span></label>'; }).join("") : '<div class="hint" style="padding:6px">' + (all.length ? "맞는 사건이 없습니다." : "연결할 다른 사건이 없습니다.") + '</div>';
      $all('.cl-list input', box).forEach(function(c){ c.onchange = function(){ var v2 = ids().filter(function(i){ return i !== c.value; }); if (c.checked) v2.push(c.value); hid.value = v2.join(","); chips(); }; }); }
    $(".cl-btn", box).onclick = function(){ pop.hidden = !pop.hidden; if (!pop.hidden){ list(); $(".cl-q", box).focus(); } };
    $(".cl-q", box).addEventListener("input", list);
    document.addEventListener("mousedown", function(e){ if (!box.contains(e.target)) pop.hidden = true; });
    chips();
  }
  // 상세 창: 연계 사건(내가 연결한 것 + 나를 연결한 것)
  function caseLinksOf(x){ var all = S.recs["case.cases"] || [], mine = (x.data.linked || []).map(function(id){ return all.filter(function(y){ return y.id === id; })[0]; }).filter(Boolean);
    var back = all.filter(function(y){ return y.id !== x.id && (y.data.linked || []).indexOf(x.id) >= 0 && mine.indexOf(y) < 0; }); return { mine: mine, back: back }; }
  function caseRefLabel(x){ var e = x.data || {}; return (e.target || "사건") + " (" + (e.start || "접수일 없음") + ")"; }
  function downloadCsv(name, cols, rows){
    var lines = [cols.map(function(c){ return c[0]; }).join(",")].concat(rows.map(function(r){ return cols.map(function(c){ var v = c[1](r); return '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"'; }).join(","); }));
    var blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name + "_" + todayStr() + ".csv"; a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); }, 1000);
  }

  /* ---------- 근무형태 현황 (목록 + 팝업, 예외 이력 탭) ---------- */
  var wtFilter = { worktypes: { q: "", type: "", ended: true, org: "", team: "" }, exceptions: { q: "", type: "", ended: true, org: "", team: "" } };
  var wtOpen = {};
  var SHORT_T = "근로시간 단축자";
  function wtOrg(d){ return d.org || ""; }
  function wtTeam(d){ return d.team || (d.org ? "" : d.dept || ""); }
  function wtTypes(d){ return String(d.type || "").split(",").map(function(s){ return s.trim(); }).filter(Boolean); }
  function wtHas(d, t){ return wtTypes(d).indexOf(t) >= 0; }
  function typeBadges(d){ var l = wtTypes(d); return l.length ? l.map(function(t){ return '<span class="badge info">' + esc(t) + '</span>'; }).join(" ") : '<span class="badge neutral">-</span>'; }
  // 단축근무 사용 회차: 같은 이름의 단축 기록을 시작일 순으로 번호 매김
  function shortRounds(records){
    var by = {}, out = {};
    records.forEach(function(x){ if (!wtHas(x.data, SHORT_T)) return; var k = String(x.data.target || "").trim() + "|" + shortReason(x.data); (by[k] = by[k] || []).push(x); });
    Object.keys(by).forEach(function(k){
      var l = by[k].sort(function(a, b){ return String(a.data.start || "").localeCompare(String(b.data.start || "")); });
      l.forEach(function(x, i){ out[x.id] = { n: i + 1, total: l.length, key: k, list: l, reason: k.split("|")[1] }; });
    });
    return out;
  }
  /* ---------- 근무형태 현황 통계 (근무형태 현황 + 예외 이력 분석) ---------- */
  function wtNav(cur){
    return '<nav class="subtabs"><a href="#/c/att/worktypes" class="' + (cur === "stats" ? "on" : "") + '">📊 통계</a><a href="#/c/att/worktypes/list" class="' + (cur === "worktypes" ? "on" : "") + '">근무형태 현황</a><a href="#/c/att/worktypes/exceptions" class="' + (cur === "exceptions" ? "on" : "") + '">예외 이력</a></nav>';
  }
  var wsPeriod = "all", wsOrgF = "", wsDash = null, wsC = null;
  var WS_PERIODS = [["all", "전체"], ["year", "올해"], ["12m", "최근 12개월"], ["36m", "최근 3년"]];
  var SHORT_R = ["육아기", "임신기", "가족돌봄", "기타"], REMOTE_R = ["전염병", "질병·부상 등", "고위험 임신부", "기타"];
  function wsFrom(p){ var n = new Date(); if (p === "all") return null; if (p === "year") return n.getFullYear() + "-01-01"; return ymd(new Date(n.getFullYear(), n.getMonth() - (p === "12m" ? 11 : 35), 1)); }
  function shortReason(d){ if (d.short_reason) return d.short_reason; var t = String(d.tags || ""); if (/가족돌봄/.test(t)) return "가족돌봄"; if (/육아기/.test(t)) return "육아기"; if (/임신/.test(t)) return "임신기"; t = String(d.content || ""); return /가족돌봄/.test(t) ? "가족돌봄" : /육아기/.test(t) ? "육아기" : /임신기/.test(t) ? "임신기" : "기타"; }
  function remoteReason(d){ var t = String(d.tags || ""); return /전염/.test(t) ? "전염병" : /임신/.test(t) ? "고위험 임신부" : t ? "질병·부상 등" : "기타"; }
  function dDays(d){ var a = parseD(d.start), b = parseD(d.end); if (!a || !b || b < a) return null; return Math.round((b - a) / 864e5) + 1; }
  function pc(a, b){ return b ? Math.round(a / b * 1000) / 10 : 0; }
  function tally(list, fn){ var m = {}; list.forEach(function(x){ var k = fn(x); if (k == null || k === "") return; (Array.isArray(k) ? k : [k]).forEach(function(kk){ m[kk] = (m[kk] || 0) + 1; }); }); return m; }
  function pairs(m, order){
    var ks = Object.keys(m);
    ks.sort(order ? function(a, b){ var ia = order.indexOf(a), ib = order.indexOf(b); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || m[b] - m[a]; } : function(a, b){ return m[b] - m[a] || a.localeCompare(b); });
    return ks.map(function(k){ return [k, m[k]]; });
  }
  function uniq(list){ var o = {}; list.forEach(function(x){ var k = String(x.data.target || "").trim(); if (k) o[k] = 1; }); return Object.keys(o).length; }
  function median(a){ if (!a.length) return null; a = a.slice().sort(function(x, y){ return x - y; }); var m = Math.floor(a.length / 2); return a.length % 2 ? a[m] : Math.round((a[m - 1] + a[m]) / 2); }
  function avg(a){ return a.length ? Math.round(a.reduce(function(s, v){ return s + v; }, 0) / a.length) : null; }
  function deltaTxt(cur, prev){ if (!prev) return cur ? "전년 동기 0건" : "전년 동기와 같음"; var d = Math.round((cur - prev) / prev * 100); return "전년 동기 " + prev + "건 대비 " + (d === 0 ? "변동 없음" : (d > 0 ? '<b class="up">▲ ' + d : '<b class="down">▼ ' + (-d)) + "%</b>"); }
  function wsBars(list, total, o){
    o = o || {};
    if (!list.length) return '<p class="hint" style="font-size:12.5px">데이터 없음</p>';
    var mx = Math.max.apply(null, list.map(function(p){ return p[1]; }));
    return '<div class="hbars">' + list.map(function(p){
      var t = o.attr ? "button" : "div", a = o.attr ? ' ' + o.attr + '="' + esc(p[0]) + '"' : '';
      return '<' + t + ' class="hb' + (o.attr ? "" : " static") + '"' + a + ' title="' + esc(p[0]) + ': ' + p[1] + (o.unit || "건") + (total ? " (" + pc(p[1], total) + "%)" : "") + (o.attr ? " · 눌러서 목록 보기" : "") + '"><span class="hl">' + esc(p[0]) + '</span><span class="ht"><i style="width:' + Math.max(2, p[1] / mx * 100) + '%"></i></span><span class="hv"><b>' + p[1] + '</b>' + (o.unit || "건") + (total ? " · " + pc(p[1], total) + "%" : "") + '</span></' + t + '>';
    }).join("") + '</div>';
  }
  // rows: [label, [v1, v2, …], attrValue?] — stacked horizontal bars, segment colors s1…s4
  function wsStack(rows, names, o){
    o = o || {};
    if (!rows.length) return '<p class="hint" style="font-size:12.5px">데이터 없음</p>';
    var mx = Math.max.apply(null, rows.map(function(r){ return r[1].reduce(function(s, v){ return s + v; }, 0); }).concat([1]));
    return '<div class="legend" style="margin-bottom:6px">' + names.map(function(n, i){ return '<span class="lg s' + (i + 1) + '"></span>' + esc(n); }).join("") + '</div><div class="hbars">' + rows.map(function(r){
      var tot = r[1].reduce(function(s, v){ return s + v; }, 0), t = o.attr ? "button" : "div";
      return '<' + t + ' class="hb' + (o.attr ? "" : " static") + '"' + (o.attr ? ' ' + o.attr + '="' + esc(r[2] || r[0]) + '"' : '') + ' title="' + esc(r[0]) + ' · ' + names.map(function(n, i){ return n + " " + r[1][i]; }).join(" · ") + '"><span class="hl">' + esc(r[0]) + '</span><span class="ht stk" style="width:' + Math.max(2, tot / mx * 100) + '%">' +
        r[1].map(function(v, i){ return v ? '<i class="s' + (i + 1) + '" style="flex:' + v + '"></i>' : ''; }).join("") + '</span><span class="hv"><b>' + tot + '</b>' + (o.unit || "건") + (o.note ? " · " + o.note(r) : "") + '</span></' + t + '>';
    }).join("") + '</div>';
  }
  // cols: [{k, label, v} or {k, label, parts:[…]}]
  function wsCols(items, o){
    o = o || {};
    if (!items.length) return '<p class="hint" style="font-size:12.5px">데이터 없음</p>';
    var tot = function(x){ return x.parts ? x.parts.reduce(function(s, v){ return s + v; }, 0) : x.v; };
    var mx = Math.max.apply(null, items.map(tot).concat([1]));
    return '<div class="cols' + (o.h ? " short" : "") + '" style="--n:' + items.length + '">' + items.map(function(x){
      var v = tot(x);
      return '<div class="col" title="' + esc(x.label) + ': ' + v + (o.unit || "건") + (x.parts && o.names ? " (" + o.names.map(function(n, i){ return n + " " + x.parts[i]; }).join(" · ") + ")" : "") + '"><span class="cv2">' + (v || "") + '</span>' +
        (x.parts ? '<div class="stk2" style="height:' + (v / mx * 100) + '%">' + x.parts.slice().reverse().map(function(p, j){ return p ? '<i class="s' + (x.parts.length - j) + '" style="flex:' + p + '"></i>' : ''; }).join("") + '</div>' : '<i style="height:' + (v / mx * 100) + '%"></i>') +
        '<span class="cl">' + esc(x.short || x.label) + '</span></div>';
    }).join("") + '</div>';
  }
  function wsPanel(title, desc, body, extra){ return '<section class="panel' + (extra || "") + '" style="margin-top:0"><div class="panel-head"><div><h2>' + title + '</h2>' + (desc ? '<div class="desc">' + desc + '</div>' : '') + '</div></div>' + body + '</section>'; }
  async function renderWtStats(c){
    var host = $("#cm"); wsC = c;
    host.innerHTML = wtNav("stats") + '<p class="hint">불러오는 중…</p>';
    try { await loadRecs("att", "worktypes"); } catch(err){ host.innerHTML = wtNav("stats") + '<div class="banner danger">불러오지 못했습니다: ' + esc(err.message) + '</div>'; return; }
    drawWtStats();
  }
  function drawWtStats(){
    var host = $("#cm"); if (!host) return;
    var recs = (S.recs["att.worktypes"] || []).filter(function(x){ return !x.data.prior; }), today = todayStr(), now = new Date(), Y = now.getFullYear(), md = today.slice(5);
    var orgs = []; recs.forEach(function(x){ var o = wtOrg(x.data); if (o && orgs.indexOf(o) < 0) orgs.push(o); }); orgs.sort();
    if (wsOrgF && orgs.indexOf(wsOrgF) < 0) wsOrgF = "";
    var from = wsFrom(wsPeriod), plabel = WS_PERIODS.filter(function(p){ return p[0] === wsPeriod; })[0][1];
    function inOrg(x){ return !wsOrgF || wtOrg(x.data) === wsOrgF; }
    function inP(x){ return !from || (x.data.start && x.data.start >= from); }
    var wtAll = recs.filter(function(x){ return (x.data.list || "worktype") === "worktype" && inOrg(x); });
    var exAll = recs.filter(function(x){ return x.data.list === "exception" && inOrg(x); });
    var wt = wtAll.filter(inP), ex = exAll.filter(inP);
    function of(list, t){ return list.filter(function(x){ return wtHas(x.data, t); }); }
    var short = of(wt, SHORT_T), remote = of(wt, "재택근무 예외자"), mobile = of(wt, "모바일 출퇴근");
    var shortAll = of(wtAll, SHORT_T), remoteAll = of(wtAll, "재택근무 예외자");
    var TYPES = REC_DEF.worktypes.fields[0][3];
    var sheets = [];

    // ① KPI
    var active = wtAll.filter(function(x){ return wtStatus(x.data) === "적용 중"; }), planned = wtAll.filter(function(x){ return wtStatus(x.data) === "예정"; });
    var ym = today.slice(0, 7);
    var mStart = wtAll.filter(function(x){ return String(x.data.start || "").slice(0, 7) === ym; }).length, mEnd = wtAll.filter(function(x){ return String(x.data.end || "").slice(0, 7) === ym; }).length;
    function ytd(list, y){ return list.filter(function(x){ var s = String(x.data.start || ""); return s.slice(0, 4) === String(y) && s.slice(5) <= md; }).length; }
    var sThis = ytd(shortAll, Y), sPrev = ytd(shortAll, Y - 1), rThis = ytd(remoteAll, Y), rPrev = ytd(remoteAll, Y - 1);
    var sReason = tally(short, function(x){ return shortReason(x.data); }), sTot = short.length;
    var exType = pairs(tally(ex, function(x){ return x.data.type || "기타"; }));
    var kpis = [
      ["현재 적용 중", uniq(active) + "<small>명</small>", active.length + "건 · 예정 " + uniq(planned) + "명"],
      ["이번 달 시작 · 종료", mStart + "<small>시작</small> " + mEnd + "<small>종료</small>", "근무형태 변경 " + (mStart + mEnd) + "건"],
      ["근로시간 단축 (" + plabel + ")", sTot + "<small>건</small>", "사용자 " + uniq(short) + "명 · 올해 신규 " + sThis + "건, " + deltaTxt(sThis, sPrev)],
      ["육아기 단축 비율", pc(sReason["육아기"] || 0, sTot) + "<small>%</small>", "임신기 " + pc(sReason["임신기"] || 0, sTot) + "%"],
      ["재택근무 예외 (올해)", rThis + "<small>건</small>", deltaTxt(rThis, rPrev)],
      ["예외 이력 (" + plabel + ")", ex.length + "<small>건</small>", exType[0] ? "가장 많은 구분: " + esc(exType[0][0]) + " " + exType[0][1] + "건" : "등록된 이력 없음"]
    ];

    // ④ 단축 세부
    var gShort = short.filter(function(x){ return x.data.gender; }), gM = tally(short, function(x){ return x.data.gender || "미기재"; });
    var cross = SHORT_R.filter(function(r){ return sReason[r]; }).map(function(r){ var l = short.filter(function(x){ return shortReason(x.data) === r; }); return [r, l.filter(function(x){ return x.data.gender === "여"; }).length, l.filter(function(x){ return x.data.gender === "남"; }).length, l.filter(function(x){ return !x.data.gender; }).length]; });
    var cut = tally(short, function(x){ var h = +x.data.weekly_hours; return h && h < 40 ? ((40 - h) / 5) + "시간" : "미기재"; });
    var durBy = {}; short.forEach(function(x){ var d = dDays(x.data); if (d == null) return; var r = shortReason(x.data); (durBy[r] = durBy[r] || []).push(d); });
    var durAll = []; Object.keys(durBy).forEach(function(k){ durAll = durAll.concat(durBy[k]); });
    var rounds = shortRounds(shortAll), perUser = {};
    Object.keys(rounds).forEach(function(id){ var r = rounds[id]; perUser[r.key] = r.total; });
    var users = Object.keys(perUser), reuse = users.filter(function(k){ return perUser[k] >= 2; }).length, maxR = users.length ? Math.max.apply(null, users.map(function(k){ return perUser[k]; })) : 0;
    var rDist = tally(users, function(k){ var n = perUser[k]; return n >= 3 ? "3회 이상" : n + "회"; });

    // 연도별 신규 시작 (사유별 스택)
    var years = []; shortAll.forEach(function(x){ var y = String(x.data.start || "").slice(0, 4); if (y && years.indexOf(y) < 0) years.push(y); }); years.sort();
    var yItems = years.map(function(y){ var l = shortAll.filter(function(x){ return String(x.data.start || "").slice(0, 4) === y; }); return { k: y, label: y + "년", short: y.slice(2) + "년", parts: SHORT_R.slice(0, 2).map(function(r){ return l.filter(function(x){ return shortReason(x.data) === r; }).length; }).concat([l.filter(function(x){ return SHORT_R.slice(0, 2).indexOf(shortReason(x.data)) < 0; }).length]) }; });
    var yRows = yItems.map(function(x, i){ var n = x.parts.reduce(function(s, v){ return s + v; }, 0), p = i ? yItems[i - 1].parts.reduce(function(s, v){ return s + v; }, 0) : null; return [x.k, n, p ? Math.round((n - p) / p * 100) : null]; });

    // 월별 동시 적용 인원 (최근 24개월)
    var conc = [];
    for (var i = 23; i >= 0; i--){
      var ms = new Date(Y, now.getMonth() - i, 1), me2 = new Date(Y, now.getMonth() - i + 1, 0), a = ymd(ms), b = ymd(me2);
      var on = function(l){ var o = {}; l.forEach(function(x){ var d = x.data; if (d.start && d.start <= b && (!d.end || d.end >= a)) o[String(d.target || "").trim()] = 1; }); return Object.keys(o).length; };
      conc.push({ k: a.slice(0, 7), label: a.slice(0, 7), short: (ms.getMonth() === 0 || i === 23 ? String(ms.getFullYear()).slice(2) + "." : "") + (ms.getMonth() + 1) + "월", parts: [on(shortAll), on(remoteAll)] });
    }

    // ⑤ 사업부별
    var HEAT_T = [["근로시간 단축", SHORT_T], ["재택근무 예외", "재택근무 예외자"], ["모바일 출퇴근", "모바일 출퇴근"], ["단시간근로", "단시간근로자"], ["고정근무", "고정근무자"]];
    var hOrgs = []; wt.concat(ex).forEach(function(x){ var o = wtOrg(x.data) || "(소속 없음)"; if (hOrgs.indexOf(o) < 0) hOrgs.push(o); });
    var heat = hOrgs.map(function(o){ var lw = wt.filter(function(x){ return (wtOrg(x.data) || "(소속 없음)") === o; }); var cells = HEAT_T.map(function(t){ return lw.filter(function(x){ return wtHas(x.data, t[1]); }).length; }); cells.push(ex.filter(function(x){ return (wtOrg(x.data) || "(소속 없음)") === o; }).length); return [o, cells]; })
      .sort(function(a, b){ return b[1].reduce(function(s, v){ return s + v; }, 0) - a[1].reduce(function(s, v){ return s + v; }, 0); });
    var hMax = Math.max.apply(null, heat.map(function(r){ return Math.max.apply(null, r[1]); }).concat([1]));
    var colTot = HEAT_T.map(function(t, j){ return heat.reduce(function(s, r){ return s + r[1][j]; }, 0); }).concat([heat.reduce(function(s, r){ return s + r[1][HEAT_T.length]; }, 0)]);
    var orgShort = pairs(tally(short, function(x){ return wtOrg(x.data) || "(소속 없음)"; })).map(function(p){ var l = short.filter(function(x){ return (wtOrg(x.data) || "(소속 없음)") === p[0]; }); return [p[0], SHORT_R.slice(0, 2).map(function(r){ return l.filter(function(x){ return shortReason(x.data) === r; }).length; }), p[0]]; });
    var teams = pairs(tally(wt, function(x){ var t = wtTeam(x.data); return t ? (wtOrg(x.data) ? wtOrg(x.data) + " " : "") + t : null; })).slice(0, 10);

    // ⑥ 재택 예외
    var rReason = tally(remote, function(x){ return remoteReason(x.data); });
    var season = []; for (var mo = 1; mo <= 12; mo++){ (function(mo){ var l = remote.filter(function(x){ return +String(x.data.start || "").slice(5, 7) === mo; }); season.push({ k: mo, label: mo + "월", parts: REMOTE_R.slice(0, 3).map(function(r){ return l.filter(function(x){ return remoteReason(x.data) === r; }).length; }) }); })(mo); }
    var peak = season.slice().sort(function(a, b){ return b.parts.reduce(function(s, v){ return s + v; }, 0) - a.parts.reduce(function(s, v){ return s + v; }, 0); })[0];
    var rDays = remote.map(function(x){ return dDays(x.data); }).filter(function(v){ return v != null; });
    var rOrg = pairs(tally(remote, function(x){ return wtOrg(x.data) || "(소속 없음)"; }));

    // ⑦ 모바일
    var mOrg = pairs(tally(mobile, function(x){ return wtOrg(x.data) || "(소속 없음)"; }));
    var mMonths = pairs(tally(mobile, function(x){ return String(x.data.start || "").slice(0, 7) || null; })).sort(function(a, b){ return a[0].localeCompare(b[0]); });
    var acc = 0, mCum = mMonths.map(function(p){ acc += p[1]; return { k: p[0], label: p[0] + " (신규 " + p[1] + ")", short: p[0].slice(2).replace("-", "."), v: acc }; });

    // ⑧ 예외 이력
    var exOrg = pairs(tally(ex, function(x){ return wtOrg(x.data) || "(소속 없음)"; }));
    var exTags = pairs(tally(ex, function(x){ return String(x.data.tags || "").split(",").map(function(s){ return s.trim(); }).filter(Boolean); })).slice(0, 8);

    // ⑨ 다가오는 변경 30일
    var in30 = ymd(new Date(Y, now.getMonth(), now.getDate() + 30)), up = [];
    wtAll.forEach(function(x){ var d = x.data; if (d.ended) return; if (d.start && d.start >= today && d.start <= in30) up.push([d.start, "시작", x]); if (d.end && d.end >= today && d.end <= in30 && d.end !== d.start) up.push([d.end, "종료", x]); });
    up.sort(function(a, b){ return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; });

    // ② 인사이트
    var ins = [];
    if (sTot) ins.push("근로시간 단축 " + sTot + "건 중 <b>육아기 " + pc(sReason["육아기"] || 0, sTot) + "%</b>, 임신기 " + pc(sReason["임신기"] || 0, sTot) + "%입니다.");
    ins.push("올해(1월 1일~" + (+md.slice(0, 2)) + "월 " + (+md.slice(3)) + "일) 근로시간 단축 신규 시작은 <b>" + sThis + "건</b>으로 " + deltaTxt(sThis, sPrev) + "입니다.");
    if (gShort.length) { var men = gShort.filter(function(x){ return x.data.gender === "남"; }), ccL = short.filter(function(x){ return shortReason(x.data) === "육아기" && x.data.gender; }); ins.push("단축 사용 중 남성은 <b>" + men.length + "건(" + pc(men.length, gShort.length) + "%)</b>" + (ccL.length ? "이며, 육아기 단축의 남성 비율은 " + pc(ccL.filter(function(x){ return x.data.gender === "남"; }).length, ccL.length) + "%" : "") + "입니다." + (short.length - gShort.length ? " (성별 미기재 " + (short.length - gShort.length) + "건 제외)" : "")); }
    if (users.length) ins.push("단축 사용자 " + users.length + "명 중 <b>" + pc(reuse, users.length) + "%(" + reuse + "명)</b>가 2회 이상 연장·재사용했고, 최다 " + maxR + "회입니다.");
    if (orgShort.length && sTot) ins.push("단축 사용은 <b>" + esc(orgShort[0][0]) + "</b>가 " + pc(orgShort[0][1].reduce(function(s, v){ return s + v; }, 0), sTot) + "%로 가장 많습니다.");
    if (remote.length) ins.push("재택근무 예외의 <b>" + pc(rReason["전염병"] || 0, remote.length) + "%가 전염병</b> 사유이며, 시작 월 기준 <b>" + peak.label + "</b>에 가장 많이 발생합니다" + (rDays.length ? " (평균 " + avg(rDays) + "일)" : "") + ".");
    if (mobile.length) ins.push("모바일 출퇴근 허용은 " + mobile.length + "건이며 " + esc(mOrg[0][0]) + "가 " + mOrg[0][1] + "건으로 가장 많습니다.");
    if (up.length) ins.push("앞으로 30일 안에 근무형태 시작 " + up.filter(function(u){ return u[1] === "시작"; }).length + "건 · 종료 " + up.filter(function(u){ return u[1] === "종료"; }).length + "건이 예정되어 있습니다.");

    // ---------- HTML ----------
    var h = wtNav("stats");
    h += '<div class="rec-tools" role="group" aria-label="분석 조건">' + WS_PERIODS.map(function(p){ return '<button class="btn sm' + (p[0] === wsPeriod ? " primary" : "") + '" data-wp="' + p[0] + '">' + p[1] + '</button>'; }).join("") +
      '<select id="wsOrg"><option value="">전체 사업부</option>' + orgs.map(function(o){ return '<option' + (o === wsOrgF ? " selected" : "") + '>' + esc(o) + '</option>'; }).join("") + '</select>' +
      '<span class="grow"></span><span class="hint" style="font-size:12px">시작일 기준 · 막대를 누르면 해당 목록으로 이동</span><button class="btn sm" id="wsPdf">⬇ PDF 다운로드</button><button class="btn sm" id="wsXls">⬇ 엑셀 다운로드</button></div>';
    h += '<div id="wsDash"><div class="rpt-h"><div><b>근무형태 현황 통계</b><span>HRM팀 노무관리파트 · 근태</span></div><div class="rpt-m">기간: ' + esc(plabel) + (from ? " (" + from + " ~ " + today + ")" : "") + (wsOrgF ? " · 사업부: " + esc(wsOrgF) : "") + '<br>기준일 ' + today + ' · 작성 ' + esc(me.name) + '</div></div>';
    h += '<div class="kpis k6">' + kpis.map(function(k){ return '<div class="kpi"><div class="k">' + esc(k[0]) + '</div><div class="v">' + k[1] + '</div><div class="s">' + k[2] + '</div></div>'; }).join("") + '</div>';
    h += '<div class="insight"><div class="ih">💡 한눈에 보기</div><ul>' + ins.map(function(s){ return '<li>' + s + '</li>'; }).join("") + '</ul></div>';
    // ③ + 연도별
    var typeRows = TYPES.map(function(t){ var l = wtAll.filter(function(x){ return wtHas(x.data, t); }); return [t, [l.filter(function(x){ return wtStatus(x.data) === "적용 중"; }).length, l.filter(function(x){ return wtStatus(x.data) === "예정"; }).length, l.filter(function(x){ return wtStatus(x.data) === "종료"; }).length]]; }).filter(function(r){ return r[1][0] + r[1][1] + r[1][2]; });
    h += '<div class="an-grid">' + wsPanel("근무형태별 현황", "전체 등록 " + wtAll.length + "건 · 상태별", wsStack(typeRows, ["적용 중", "예정", "종료"], { attr: "data-wst", note: function(r){ return "적용 " + r[1][0]; } })) +
      wsPanel("근로시간 단축 신규 시작 추이", "연도별 · 사유별 (" + (years[0] || "-") + "~" + (years[years.length - 1] || "-") + ")",
        '<div class="legend" style="margin-bottom:4px"><span class="lg s1"></span>육아기<span class="lg s2"></span>임신기</div>' + wsCols(yItems, { names: SHORT_R }) +
        '<div class="scrollx" style="margin-top:8px"><table class="tbl" style="min-width:0"><thead><tr><th>연도</th>' + yRows.map(function(r){ return '<th class="n">' + r[0] + '</th>'; }).join("") + '</tr></thead><tbody><tr><td>신규</td>' + yRows.map(function(r){ return '<td class="n">' + r[1] + '</td>'; }).join("") + '</tr><tr><td>전년 대비</td>' + yRows.map(function(r){ return '<td class="n">' + (r[2] == null ? "-" : (r[2] > 0 ? '<span class="up">+' + r[2] + '%</span>' : '<span class="down">' + r[2] + '%</span>')) + '</td>'; }).join("") + '</tr></tbody></table></div>' +
        '<p class="hint" style="font-size:11.5px;margin:6px 0 0">' + Y + '년 수치에는 앞으로 시작 예정인 건도 포함됩니다.</p>') + '</div>';
    // ④ 단축 상세
    h += '<h3 class="ws-h">근로시간 단축 분석 <span>' + esc(plabel) + ' · ' + sTot + '건 · 사용자 ' + uniq(short) + '명</span></h3><div class="ws-grid">' +
      wsPanel("단축 사유", "육아기 · 임신기", wsBars(pairs(sReason, SHORT_R), sTot)) +
      wsPanel("성별", gShort.length ? "성별 기재 " + gShort.length + "건" : "성별 데이터 없음", wsBars(pairs(gM, ["여", "남", "미기재"]), sTot) +
        (cross.length ? '<table class="tbl mini"><thead><tr><th>사유</th><th class="n">여</th><th class="n">남</th><th class="n">미기재</th><th class="n">남성 비율</th></tr></thead><tbody>' + cross.map(function(r){ return '<tr><td>' + r[0] + '</td><td class="n">' + r[1] + '</td><td class="n">' + r[2] + '</td><td class="n">' + r[3] + '</td><td class="n">' + (r[1] + r[2] ? pc(r[2], r[1] + r[2]) + "%" : "-") + '</td></tr>'; }).join("") + '</tbody></table>' : '')) +
      wsPanel("1일 단축 시간", "1주 소정근로시간 기준 (40 − 주 시간) ÷ 5", wsBars(pairs(cut, ["1시간", "2시간", "3시간", "4시간", "5시간", "미기재"]), sTot)) +
      wsPanel("사용 기간", "적용 시작~종료 일수", durAll.length ? '<div class="ws-num"><div><b>' + avg(durAll) + '</b>일<span>평균</span></div><div><b>' + median(durAll) + '</b>일<span>중앙값</span></div><div><b>' + Math.max.apply(null, durAll) + '</b>일<span>최장</span></div></div>' +
        '<table class="tbl mini"><thead><tr><th>사유</th><th class="n">건수</th><th class="n">평균</th><th class="n">중앙값</th></tr></thead><tbody>' + SHORT_R.filter(function(r){ return durBy[r]; }).map(function(r){ return '<tr><td>' + r + '</td><td class="n">' + durBy[r].length + '</td><td class="n">' + avg(durBy[r]) + '일</td><td class="n">' + median(durBy[r]) + '일</td></tr>'; }).join("") + '</tbody></table>' : '<p class="hint">데이터 없음</p>') +
      wsPanel("연장·재사용", "사용자별 단축 횟수 (전체 기간)", users.length ? '<div class="ws-num"><div><b>' + pc(reuse, users.length) + '</b>%<span>2회 이상 사용</span></div><div><b>' + (Math.round(Object.keys(rounds).length / users.length * 10) / 10) + '</b>회<span>1인 평균</span></div><div><b>' + maxR + '</b>회<span>최다</span></div></div>' + wsBars(pairs(rDist, ["1회", "2회", "3회 이상"]), users.length, { unit: "명" }) : '<p class="hint">데이터 없음</p>') +
      wsPanel("월별 동시 적용 인원", "최근 24개월 · 그 달에 하루라도 적용된 실인원", '<div class="legend" style="margin-bottom:4px"><span class="lg s1"></span>근로시간 단축<span class="lg s2"></span>재택근무 예외</div>' + wsCols(conc, { names: ["근로시간 단축", "재택근무 예외"], unit: "명", h: 1 }), " wide") + '</div>';
    // ⑤ 사업부별
    h += '<h3 class="ws-h">사업부별 통계 <span>' + esc(plabel) + '</span></h3>' +
      wsPanel("사업부 × 근무형태", "칸이 진할수록 많음 · 칸을 누르면 목록으로 이동", heat.length ? '<div class="scrollx"><table class="tbl heat"><thead><tr><th>사업부</th>' + HEAT_T.map(function(t){ return '<th class="n">' + t[0] + '</th>'; }).join("") + '<th class="n">예외 이력</th><th class="n">합계</th></tr></thead><tbody>' +
        heat.map(function(r){ var tot = r[1].reduce(function(s, v){ return s + v; }, 0); return '<tr><td><b>' + esc(r[0]) + '</b></td>' + r[1].map(function(v, j){ var a = v ? (0.08 + 0.62 * v / hMax).toFixed(2) : 0; return '<td class="n' + (v ? " clk" : "") + '"' + (v ? ' data-heat="' + esc(r[0]) + '|' + (j < HEAT_T.length ? HEAT_T[j][1] : "@ex") + '"' : '') + ' style="' + (v ? "background:rgba(0,114,206," + a + ")" + (a > 0.45 ? ";color:#fff" : "") : "") + '">' + (v || '<span class="hint">-</span>') + '</td>'; }).join("") + '<td class="n"><b>' + tot + '</b></td></tr>'; }).join("") +
        '<tr class="sum"><td>합계</td>' + colTot.map(function(v){ return '<td class="n"><b>' + v + '</b></td>'; }).join("") + '<td class="n"><b>' + colTot.reduce(function(s, v){ return s + v; }, 0) + '</b></td></tr></tbody></table></div>' : '<p class="hint">데이터 없음</p>') +
      '<div class="an-grid" style="margin-top:16px">' + wsPanel("사업부별 근로시간 단축 사유", "육아기 · 임신기", wsStack(orgShort, ["육아기", "임신기"], { attr: "data-wso" })) +
      wsPanel("근무형태 등록이 많은 팀 (상위 10)", "모든 근무형태 합계", wsBars(teams, 0)) + '</div>';
    // ⑥ 재택 예외 · ⑦ 모바일 · ⑧ 예외 이력
    h += '<h3 class="ws-h">재택근무 예외 · 모바일 출퇴근 · 예외 이력 <span>' + esc(plabel) + '</span></h3><div class="ws-grid">' +
      wsPanel("재택근무 예외 사유", remote.length + "건" + (rDays.length ? " · 평균 " + avg(rDays) + "일, 최장 " + Math.max.apply(null, rDays) + "일" : ""), wsBars(pairs(rReason, REMOTE_R), remote.length)) +
      wsPanel("재택근무 예외 발생 시기", "시작 월 기준 (계절성)", '<div class="legend" style="margin-bottom:4px"><span class="lg s1"></span>전염병<span class="lg s2"></span>질병·부상<span class="lg s3"></span>고위험 임신부</div>' + wsCols(season, { names: REMOTE_R.slice(0, 3), h: 1 })) +
      wsPanel("재택근무 예외 사업부별", "", wsBars(rOrg, remote.length)) +
      wsPanel("모바일 출퇴근 사업부별", mobile.length + "건", wsBars(mOrg, mobile.length)) +
      wsPanel("모바일 출퇴근 누적 추이", "적용 시작 월 기준", wsCols(mCum, { h: 1 })) +
      wsPanel("예외 이력 구분", ex.length + "건 · 누르면 예외 이력으로 이동", wsBars(exType, ex.length, { attr: "data-wsx" }) + (exOrg.length ? '<h4 class="ws-h4">사업부별</h4>' + wsBars(exOrg, ex.length) : '') + (exTags.length ? '<h4 class="ws-h4">태그</h4>' + wsBars(exTags, 0) : '')) + '</div>';
    // ⑨ 다가오는 변경
    h += wsPanel("앞으로 30일 근무형태 변경", today + " ~ " + in30 + " · 행을 누르면 세부 내용", up.length ? '<div class="scrollx"><table class="tbl"><thead><tr><th>날짜</th><th>구분</th><th>이름</th><th>소속 · 팀</th><th>근무형태</th><th>사유·태그</th></tr></thead><tbody>' +
      up.map(function(u){ var d = u[2].data; return '<tr class="clk" data-wsr="' + u[2].id + '"><td>' + u[0] + '</td><td><span class="badge ' + (u[1] === "시작" ? "good" : "neutral") + '">' + u[1] + '</span></td><td><b>' + esc(d.target || "") + '</b></td><td>' + esc([wtOrg(d), wtTeam(d)].filter(Boolean).join(" · ")) + '</td><td>' + typeBadges(d) + '</td><td>' + esc(d.tags || "") + '</td></tr>'; }).join("") + '</tbody></table></div>' : '<p class="hint">30일 안에 예정된 변경이 없습니다.</p>', " ws-up");
    h += '</div>';
    host.innerHTML = h;

    // ---------- 엑셀용 표 ----------
    sheets.push(["요약", [["근무형태 현황 통계"], [], ["기간", plabel + (from ? " (" + from + " ~ " + today + ")" : "")], ["사업부", wsOrgF || "전체"], ["기준일", today], ["작성", me.name], [], ["항목", "값", "비고"]]
      .concat(kpis.map(function(k){ return [k[0], k[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), k[2].replace(/<[^>]+>/g, "")]; })).concat([[], ["한눈에 보기"]]).concat(ins.map(function(s){ return [s.replace(/<[^>]+>/g, "")]; })), [30, 24, 60]]);
    sheets.push(["근무형태별", [["근무형태", "적용 중", "예정", "종료", "합계"]].concat(typeRows.map(function(r){ return [r[0]].concat(r[1]).concat([r[1][0] + r[1][1] + r[1][2]]); })), [18, 10, 10, 10, 10]]);
    sheets.push(["단축 사유·성별", [["사유", "건수", "비율(%)"]].concat(pairs(sReason, SHORT_R).map(function(p){ return [p[0], p[1], pc(p[1], sTot)]; })).concat([[], ["사유", "여", "남", "미기재", "남성 비율(%)"]]).concat(cross.map(function(r){ return [r[0], r[1], r[2], r[3], r[1] + r[2] ? pc(r[2], r[1] + r[2]) : ""]; }))
      .concat([[], ["1일 단축 시간", "건수"]]).concat(pairs(cut, ["1시간", "2시간", "3시간", "4시간", "5시간", "미기재"])).concat([[], ["사용 기간(일)", "평균", "중앙값"], ["전체", avg(durAll), median(durAll)]]).concat(SHORT_R.filter(function(r){ return durBy[r]; }).map(function(r){ return [r, avg(durBy[r]), median(durBy[r])]; }))
      .concat([[], ["사용 횟수", "사용자 수"]]).concat(pairs(rDist, ["1회", "2회", "3회 이상"])), [16, 10, 10, 10, 12]]);
    sheets.push(["연도별 추이", [["연도", "육아기", "임신기", "기타", "합계", "전년 대비(%)"]].concat(yItems.map(function(x, i){ return [x.k].concat(x.parts).concat([yRows[i][1], yRows[i][2] == null ? "" : yRows[i][2]]); })).concat([[], ["월", "단축 적용 인원", "재택 예외 적용 인원"]]).concat(conc.map(function(x){ return [x.k].concat(x.parts); })), [10, 10, 10, 12, 8, 8, 12]]);
    sheets.push(["사업부×근무형태", [["사업부"].concat(HEAT_T.map(function(t){ return t[0]; })).concat(["예외 이력", "합계"])].concat(heat.map(function(r){ return [r[0]].concat(r[1]).concat([r[1].reduce(function(s, v){ return s + v; }, 0)]); })).concat([["합계"].concat(colTot).concat([colTot.reduce(function(s, v){ return s + v; }, 0)])]), [14, 12, 12, 12, 10, 10, 10, 8]]);
    sheets.push(["재택 예외", [["사유", "건수", "비율(%)"]].concat(pairs(rReason, REMOTE_R).map(function(p){ return [p[0], p[1], pc(p[1], remote.length)]; })).concat([[], ["시작 월", "전염병", "질병·부상 등", "고위험 임신부"]]).concat(season.map(function(x){ return [x.label].concat(x.parts); })).concat([[], ["사업부", "건수"]]).concat(rOrg), [14, 10, 12, 12]]);
    sheets.push(["모바일·예외 이력", [["모바일 출퇴근 사업부", "건수"]].concat(mOrg).concat([[], ["예외 이력 구분", "건수"]]).concat(exType).concat([[], ["예외 이력 사업부", "건수"]]).concat(exOrg), [22, 10]]);
    sheets.push(["다가오는 변경", [["날짜", "구분", "이름", "소속", "팀", "근무형태", "사유·태그"]].concat(up.map(function(u){ var d = u[2].data; return [u[0], u[1], d.target || "", wtOrg(d), wtTeam(d), d.type || "", d.tags || ""]; })), [12, 8, 10, 10, 20, 24, 24]]);
    wsDash = { plabel: plabel, sheets: sheets };

    // ---------- 이벤트 ----------
    function toList(type, org){ wtFilter.worktypes = { q: "", type: type || "", ended: true, org: org || "", team: "" }; location.hash = "#/c/att/worktypes/list"; }
    $all("[data-wp]", host).forEach(function(b){ b.onclick = function(){ wsPeriod = b.dataset.wp; drawWtStats(); }; });
    $("#wsOrg").onchange = function(e){ wsOrgF = e.target.value; drawWtStats(); };
    $all("[data-wst]", host).forEach(function(b){ b.onclick = function(){ toList(b.dataset.wst, wsOrgF); }; });
    $all("[data-wso]", host).forEach(function(b){ b.onclick = function(){ toList(SHORT_T, b.dataset.wso === "(소속 없음)" ? "" : b.dataset.wso); }; });
    $all("[data-wsx]", host).forEach(function(b){ b.onclick = function(){ wtFilter.exceptions = { q: "", type: b.dataset.wsx, ended: true, org: wsOrgF, team: "" }; location.hash = "#/c/att/worktypes/exceptions"; }; });
    $all("[data-heat]", host).forEach(function(td){ td.onclick = function(){ var p = td.dataset.heat.split("|"), o = p[0] === "(소속 없음)" ? "" : p[0]; if (p[1] === "@ex"){ wtFilter.exceptions = { q: "", type: "", ended: true, org: o, team: "" }; location.hash = "#/c/att/worktypes/exceptions"; } else toList(p[1], o); }; });
    $all("[data-wsr]", host).forEach(function(tr){ tr.onclick = function(){ var x = recs.filter(function(r){ return r.id === tr.dataset.wsr; })[0]; if (x) wtDetail(wsC, "worktypes", x, drawWtStats); }; });
    $("#wsXls").onclick = function(){
      if (!window.XLSX){ alert("엑셀 도구를 불러오지 못했습니다. 새로고침 후 다시 시도하세요."); return; }
      var wb = XLSX.utils.book_new();
      wsDash.sheets.forEach(function(s){ var ws = XLSX.utils.aoa_to_sheet(s[1]); ws["!cols"] = s[2].map(function(w){ return { wch: w }; }); XLSX.utils.book_append_sheet(wb, ws, s[0]); });
      XLSX.writeFile(wb, "근무형태현황_통계_" + wsDash.plabel.replace(/\s/g, "") + (wsOrgF ? "_" + wsOrgF : "") + "_" + todayStr() + ".xlsx");
      logp("worktypes", "export", "xlsx " + wsDash.plabel);
    };
    $("#wsPdf").onclick = function(){ exportPdf(this, $("#wsDash"), "근무형태현황_통계_" + wsDash.plabel.replace(/\s/g, "") + (wsOrgF ? "_" + wsOrgF : "") + "_" + todayStr() + ".pdf", "worktypes", "pdf " + wsDash.plabel); };
  }
  /* =====================================================================
     공통 현황표 (휴가·휴직·사건·징계·산업안전보건·노사협의회·노무자문·법령정보)
     REC_DEF[key].gen 으로 열·필터·통계를 정의하고 renderGen 이 그립니다.
     ===================================================================== */
  var ORG_LIST = ["MS", "HQ", "CC", "CC CTO", "DW", "EN", "ST", "PA", "CF", "MT", "SP"];
  var genF = {};
  function genFilter(k){ return genF[k] || (genF[k] = { q: "", type: "", org: "", team: "", st: "", ended: true }); }
  function pStatus(d){ var s = wtStatus(d); return s === "적용 중" ? "진행 중" : s; }
  // 기준일(휴가·휴직 목록): 그 날짜 기준으로 진행 중·예정·종료를 다시 계산(저장값은 바꾸지 않음)
  var genRef = "";
  function pStatusAt(d, ref){ if (d.prior) return "입사 전"; if (d.retired && d.retired.at && d.start && d.start > d.retired.at) return "종료"; if (d.start && d.start > ref) return "예정"; if (d.end && d.end < ref) return "종료"; if (!d.end && d.ended) return "종료"; return d.start ? "진행 중" : pStatus(d); }
  function genStatus(def, d){ var g = def.gen; if (g.status === "period") return genRef ? pStatusAt(d, genRef) : pStatus(d); if (g.status) return d[g.status] || "-"; return ""; }
  function stCls(s){ return /종료|종결|완료|시행$|현행 유지|입사 전/.test(s) ? "neutral" : /예정|접수|입법예고|승인 대기|주소 필요|검토 중|미해결|백로그|요청/.test(s) ? "warn" : /실패|해당\(인정\)/.test(s) ? "danger" : "good"; }
  function fLabel(def, k){ for (var i = 0; i < def.fields.length; i++) if (def.fields[i][0] === k) return def.fields[i][1]; return k; }
  function genCell(def, k, d){
    if (k === "_period") return esc((d.start || "") + (d.end && d.end !== d.start ? " ~ " + d.end : ""));
    if (k === "_status"){ var s = genStatus(def, d); return '<span class="badge ' + stCls(s) + '">' + esc(s) + '</span>' + rtTag(d); }
    if (k === "_files") return (d.files || []).length ? '📎 ' + d.files.length : '';
    if (k === "_limit") return limitShort(d);
    var v = d[k]; if (v == null || v === "") return "";
    if (k === def.gen.typeF) return String(v).split(",").map(function(t){ return '<span class="badge info">' + esc(t.trim()) + '</span>'; }).join(" ") + (d.prior ? ' <span class="badge neutral">입사 전</span>' : '');
    if (k === def.gen.nameF) return '<b>' + esc(v) + '</b>';
    if (k === "days") return esc(v) + "일";
    if (k === "url") return '<a href="' + esc(v) + '" target="_blank" rel="noopener" onclick="event.stopPropagation()">원문 ↗</a>';
    v = String(v); return esc(v.length > 46 ? v.slice(0, 46) + "…" : v);
  }
  function genColLabel(def, k){ return k === "_linked" ? "연계" : k === "_period" ? (def.gen.periodLabel || "기간") : k === "_status" ? "상태" : k === "_files" ? "첨부" : k === "_limit" ? "한도·잔여" : fLabel(def, k); }
  function genNav(c, menu, def, cur){
    if (!def.gen.stats) return "";
    var base = '#/c/' + c.id + '/' + menu;
    if (def.gen.statsFirst) return '<nav class="subtabs"><a href="' + base + '" class="' + (cur === "stats" ? "on" : "") + '">📊 통계</a><a href="' + base + '/list" class="' + (cur === "list" ? "on" : "") + '">' + esc(def.title) + '</a></nav>';
    return '<nav class="subtabs"><a href="' + base + '" class="' + (cur === "list" ? "on" : "") + '">' + esc(def.title) + '</a><a href="' + base + '/stats" class="' + (cur === "stats" ? "on" : "") + '">📊 통계</a></nav>';
  }
  function genRows(c, def){ var key = c.id + "." + def.menu; return (S.recs[key] || []).filter(function(x){ return !def.list || (x.data.list || def.gen.defaultList) === def.list; }); }
  async function renderGen(c, defKey, sub, hostSel){
    var def = REC_DEF[defKey], g = def.gen, key = c.id + "." + def.menu, host = $(hostSel || "#cm"), f = genFilter(defKey);
    try { await loadRecs(c.id, def.menu); } catch(err){ host.innerHTML = '<div class="banner danger">불러오지 못했습니다: ' + esc(err.message) + '</div>'; return; }
    if (!$(hostSel || "#cm")) return;
    if (g.stats && (g.statsFirst ? sub !== "list" : sub === "stats")){ drawGenStats(c, defKey, host); return; }
    var refOn = defKey === "leave" || defKey === "absence"; genRef = refOn ? f.ref || "" : "";
    issReset(); var all = genRows(c, def), w = can(key, "write"), issOn = g.cols.indexOf("_limit") >= 0;
    var types = g.typeF ? (def.fields.filter(function(x){ return x[0] === g.typeF; })[0][3] || []) : [];
    var byType = tally(all, function(x){ return String(x.data[g.typeF] || "").split(",").map(function(s){ return s.trim(); }).filter(Boolean); });
    var shownTypes = types.filter(function(t){ return byType[t]; }); Object.keys(byType).forEach(function(t){ if (shownTypes.indexOf(t) < 0) shownTypes.push(t); });
    var prog = {}; if (g.status === "period") all.forEach(function(x){ var t = x.data[g.typeF] || "(미기재)", o = prog[t] = prog[t] || { n: 0, on: 0, pl: 0, prior: 0 }; if (x.data.prior){ o.prior++; return; } o.n++; var s = genStatus(def, x.data); if (s === "진행 중") o.on++; else if (s === "예정") o.pl++; });
    var hasOrg = def.fields.some(function(x){ return x[0] === "org"; }), hasTeam = def.fields.some(function(x){ return x[0] === "team"; });
    var orgs = [], teams = [], sts = [];
    all.forEach(function(x){ var d = x.data; if (d.org && orgs.indexOf(d.org) < 0) orgs.push(d.org); if (d.team && (!f.org || d.org === f.org) && teams.indexOf(d.team) < 0) teams.push(d.team); var s = genStatus(def, d); if (s && sts.indexOf(s) < 0) sts.push(s); });
    orgs.sort(); teams.sort(); if (f.team && teams.indexOf(f.team) < 0) f.team = "";
    host.innerHTML = genNav(c, def.menu, def, "list") +
      (g.hint ? '<div class="hint" style="font-size:12.5px;margin:-4px 0 12px">' + g.hint + ' 행을 누르면 세부 내용이 열립니다.</div>' : '') +
      (shownTypes.length ? '<div class="mini-stats">' + shownTypes.map(function(t){ var pc2 = g.status === "period" ? prog[t] || { on: 0, pl: 0, n: 0 } : null;
        return '<button class="ms ms-btn' + (f.type === t ? " on" : "") + '" data-ft="' + esc(t) + '">' + esc(t) + '<b>' + (pc2 ? pc2.n : byType[t] || 0) + (pc2 ? '<small style="font-size:11px;font-weight:600;margin-left:2px">건</small>' : '') + '</b>' +
          (pc2 ? '<small class="hint" style="display:block;font-size:10.5px;font-weight:500">' + (genRef ? md(genRef) + ' ' : '') + '진행 ' + pc2.on + ' · 예정 ' + pc2.pl + (pc2.prior ? ' · 입사 전 ' + pc2.prior : '') + '</small>' : '') + '</button>'; }).join("") + (issOn && linkReady() ? issueBtn(issueCount(key, all), f.iss) : '') + '</div>' : '') +
      '<div class="rec-tools">' + (def.fields.some(function(z){ return z[0] === "prior"; }) ? '<label class="hint" style="font-size:12.5px;display:inline-flex;gap:4px;align-items:center"><input type="checkbox" id="gHidePrior"' + (f.hidePrior ? " checked" : "") + '>입사 전 이력 숨기기</label>' : '') + (g.groups ? '<select id="gGrp"><option value="">전체 제도</option>' + g.groups.map(function(z){ return '<option' + (z[0] === f.grp ? " selected" : "") + '>' + esc(z[0]) + '</option>'; }).join("") + '</select>' : '') + (hasOrg ? '<select id="gOrg"><option value="">전체 소속</option>' + orgs.map(function(o){ return '<option' + (o === f.org ? " selected" : "") + '>' + esc(o) + '</option>'; }).join("") + '</select>' : '') +
      (hasTeam ? '<select id="gTeam"><option value="">전체 팀</option>' + teams.map(function(t){ return '<option' + (t === f.team ? " selected" : "") + '>' + esc(t) + '</option>'; }).join("") + '</select>' : '') +
      (g.status ? '<select id="gSt"><option value="">전체 상태</option>' + sts.map(function(s){ return '<option' + (s === f.st ? " selected" : "") + '>' + esc(s) + '</option>'; }).join("") + '</select>' : '') +
      (refOn ? '<span class="ov-per ref-box" title="이 날짜 기준으로 진행 중·예정·종료를 계산합니다"><span class="hint">기준일</span><input type="date" id="gRef" value="' + esc(f.ref || "") + '">' +
        [["진행 중", "진행 중"], ["예정", "예정"], ["종료", "종료"], ["", "전체"]].map(function(v){ return '<button type="button" class="btn sm' + (f.ref && (f.st || "") === v[0] ? " primary" : "") + '" data-gref="' + v[0] + '">' + v[1] + '</button>'; }).join("") +
        (f.ref ? '<button type="button" class="btn sm ghost" id="gRefX" title="오늘 기준으로 돌아가기">✕</button>' : '') + '</span>' : '') +
      (g.periodSel ? '<span class="ov-per"><span class="hint">' + esc(fLabel(def, g.sort || "start")) + '</span><input type="date" id="gFrom" value="' + esc(f.from || "") + '"><span>~</span><input type="date" id="gTo" value="' + esc(f.to || "") + '"><button type="button" class="btn sm" data-gper="y">올해</button><button type="button" class="btn sm" data-gper="3m">최근 3개월</button><button type="button" class="btn sm" data-gper="">전체</button></span>' : '') +
      (g.yearSel ? '<select id="gYear"><option value="">전체 연도</option>' + ovUniq(all.map(function(x){ return String(x.data[g.sort || "start"] || "").slice(0, 4); }).filter(function(y){ return /^\d{4}$/.test(y); })).reverse().map(function(y){ return '<option value="' + y + '"' + (y === f.year ? " selected" : "") + '>' + y + '년</option>'; }).join("") + '</select>' : '') +
      (g.typeSel ? '<select id="gType"><option value="">전체 ' + esc(genColLabel(def, g.typeF)) + '</option>' + shownTypes.map(function(t){ return '<option' + (t === f.type ? " selected" : "") + '>' + esc(t) + '</option>'; }).join("") + '</select>' : '') +
      (g.sortOpts ? '<select id="gSort" title="정렬 순서">' + [["", esc(fLabel(def, g.sort || "start")) + " 최신순"]].concat(g.sortOpts.map(function(k){ return [k, esc(genColLabel(def, k)) + "별"]; })).map(function(o){ return '<option value="' + o[0] + '"' + ((f.sortBy || "") === o[0] ? " selected" : "") + '>정렬: ' + o[1] + '</option>'; }).join("") + '</select>' : '') +
      (issOn && f.iss ? issueLvSel(f, issueCount(key, all)) : '') + '<input type="search" id="gQ" placeholder="검색" value="' + esc(f.q) + '"><span class="grow"></span><span class="hint" id="gCnt" style="font-size:12px"></span>' +
      '<button class="btn sm" id="gCsv">CSV 내려받기</button>' + (w ? '<button class="btn sm primary" id="gAdd">+ ' + esc(def.noun) + ' 추가</button>' : '') + '</div>' + (refOn ? '<div id="gRefSum"></div>' : '') + '<div id="gTbl"></div>';
    var list = [];
    function rer(){ renderGen(c, defKey, sub, hostSel); }
    function draw(){ genRef = refOn ? f.ref || "" : ""; try { draw0(); } finally { genRef = ""; } }
    function draw0(){
      var q = f.q.trim();
      var grpT = f.grp && g.groups ? (g.groups.filter(function(z){ return z[0] === f.grp; })[0] || [0, null])[1] : null;
      list = all.filter(function(x){ var d = x.data; return (!issOn || issueMatch(key, x, f)) && (!f.hidePrior || !d.prior) && (!grpT || grpT.indexOf(d[g.typeF]) >= 0) && (!f.type || String(d[g.typeF] || "").split(",").map(function(s){ return s.trim(); }).indexOf(f.type) >= 0) && (!f.org || d.org === f.org) && (!f.team || d.team === f.team) && (refOn || !f.st || genStatus(def, d) === f.st) &&
        (!f.year || String(d[g.sort || "start"] || "").slice(0, 4) === f.year) &&
        (!f.from || String(d[g.sort || "start"] || "") >= f.from) && (!f.to || (d[g.sort || "start"] && String(d[g.sort || "start"]) <= f.to)) &&
        (!q || def.fields.map(function(z){ return d[z[0]]; }).join(" ").indexOf(q) >= 0); })
        .sort(defKey === "laws" ? lawCmp : function(a, b){ var k = g.sort || "start";
          if (f.sortBy){ var sb2 = f.sortBy, va = sb2 === "_status" ? genStatus(def, a.data) : String(a.data[sb2] || ""), vb = sb2 === "_status" ? genStatus(def, b.data) : String(b.data[sb2] || "");
            if (va !== vb){ if (!va) return 1; if (!vb) return -1; var fk = sb2 === "_status" ? g.status : sb2, opts = (def.fields.filter(function(z){ return z[0] === fk; })[0] || [])[3]; if (Array.isArray(opts)){ var ia = opts.indexOf(va), ib = opts.indexOf(vb); if (ia >= 0 && ib >= 0) return ia - ib; } return va.localeCompare(vb); } }
          return String(b.data[k] || "").localeCompare(String(a.data[k] || "")) || String(a.data[g.nameF] || "").localeCompare(String(b.data[g.nameF] || "")); });
      if (refOn){ var list0 = list, refD = f.ref || todayStr(); if (f.st) list = list0.filter(function(x){ return genStatus(def, x.data) === f.st; });
        var on = list0.filter(function(x){ return genStatus(def, x.data) === "진행 중"; }), pl = list0.filter(function(x){ return genStatus(def, x.data) === "예정"; }), bt = tally(on, function(x){ return [x.data[g.typeF] || "(미기재)"]; });
        $("#gRefSum").innerHTML = '<div class="banner ' + (f.ref ? "info" : "") + ' ref-sum"><b>' + esc(refD) + (f.ref ? '' : '(오늘)') + ' 기준</b> ' + (defKey === "absence" ? "휴직" : "휴가") + ' 중 <b>' + on.length + '</b>건 · 예정 <b>' + pl.length + '</b>건' +
          (on.length ? ' <span class="hint">(' + Object.keys(bt).sort(function(a, b){ return bt[b] - bt[a]; }).map(function(t){ return esc(t) + ' ' + bt[t]; }).join(" · ") + ')</span>' : '') +
          (f.org || f.team || f.type || f.grp ? ' <span class="hint">· 필터: ' + esc([f.grp, f.type, f.org, f.team].filter(Boolean).join(" / ")) + '</span>' : '') + '</div>'; }
      $("#gCnt").textContent = list.length + "건";
      var cols2 = g.cols.concat(issOn && f.iss ? ["_issue"] : []);
      function cell(k, x){ if (k === "_issue") return issueBadges(recIssues(key, x)); if (k === "_linked"){ var lk = caseLinksOf(x), n = lk.mine.length + lk.back.length; return n ? '<span class="badge info" title="' + esc(lk.mine.concat(lk.back).map(function(y){ return y.data.target; }).join(", ")) + '">' + n + '건</span>' : ''; } var h2 = genCell(def, k, x.data); return issOn && k === g.nameF ? h2 + orgChangedBadge(nm(x.data)) : h2; }
      $("#gTbl").innerHTML = '<div class="tbl-box"><table class="rec compact"><thead><tr>' + cols2.map(function(k){ return '<th>' + (k === "_issue" ? "이상 사유" : esc(genColLabel(def, k))) + '</th>'; }).join("") + '</tr></thead><tbody>' +
        (list.length ? list.map(function(x){ var s = genStatus(def, x.data); return '<tr class="clk' + (/종료|종결/.test(s) ? " ended" : "") + '" data-rid="' + x.id + '" tabindex="0">' + cols2.map(function(k){ return '<td>' + cell(k, x) + '</td>'; }).join("") + '</tr>'; }).join("")
          : '<tr><td colspan="' + cols2.length + '" class="hint" style="padding:18px">해당하는 항목이 없습니다.</td></tr>') + '</tbody></table></div>';
      $all("#gTbl tr[data-rid]").forEach(function(tr){ function o(){ genDetail(c, defKey, all.filter(function(x){ return x.id === tr.dataset.rid; })[0], rer); } tr.onclick = o; tr.onkeydown = function(e){ if (e.key === "Enter") o(); }; });
    }
    draw();
    $all("[data-ft]", host).forEach(function(b){ b.onclick = function(){ f.type = f.type === b.dataset.ft ? "" : b.dataset.ft; rer(); }; });
    if ($("#gGrp")) $("#gGrp").onchange = function(e){ f.grp = e.target.value; f.type = ""; draw(); };
    if ($("#gHidePrior")) $("#gHidePrior").onchange = function(e){ f.hidePrior = e.target.checked; draw(); };
    if (issOn && !linkReady()) loadLinked().then(function(){ if ($("#gTbl")) rer(); });
    $all("[data-fiss]", host).forEach(function(b){ b.onclick = function(){ f.iss = !f.iss; f.type = ""; rer(); }; });
    if ($("#fIssLv")) $("#fIssLv").onchange = function(e){ f.issLv = e.target.value; draw(); };
    if ($("#gOrg")) $("#gOrg").onchange = function(e){ f.org = e.target.value; f.team = ""; rer(); };
    if ($("#gTeam")) $("#gTeam").onchange = function(e){ f.team = e.target.value; draw(); };
    if ($("#gSt")) $("#gSt").onchange = function(e){ f.st = e.target.value; draw(); };
    if ($("#gRef")) $("#gRef").onchange = function(e){ f.ref = e.target.value; if (f.ref && !f.st) f.st = "진행 중"; rer(); };
    $all("[data-gref]", host).forEach(function(b){ b.onclick = function(){ if (!f.ref) f.ref = todayStr(); f.st = b.dataset.gref; rer(); }; });
    if ($("#gRefX")) $("#gRefX").onclick = function(){ f.ref = ""; f.st = ""; rer(); };
    if ($("#gYear")) $("#gYear").onchange = function(e){ f.year = e.target.value; draw(); };
    if ($("#gFrom")) $("#gFrom").onchange = function(e){ f.from = e.target.value; draw(); };
    if ($("#gTo")) $("#gTo").onchange = function(e){ f.to = e.target.value; draw(); };
    $all("[data-gper]", host).forEach(function(b){ b.onclick = function(){ var k = b.dataset.gper, t = todayStr(); f.from = k === "y" ? t.slice(0, 4) + "-01-01" : k === "3m" ? ymd(new Date(new Date().getFullYear(), new Date().getMonth() - 3, new Date().getDate())) : ""; f.to = k ? t : ""; $("#gFrom").value = f.from; $("#gTo").value = f.to; draw(); }; });
    if ($("#gType")) $("#gType").onchange = function(e){ f.type = e.target.value; rer(); };
    if ($("#gSort")) $("#gSort").onchange = function(e){ f.sortBy = e.target.value; draw(); };
    $("#gQ").addEventListener("input", function(e){ f.q = e.target.value; draw(); });
    $("#gCsv").onclick = function(){ genRef = refOn ? f.ref || "" : ""; try { downloadCsv(def.title + (genRef ? "_" + genRef + "기준" : ""), (genRef ? [["기준일", function(){ return genRef; }]] : []).concat(def.fields.map(function(z){ return [z[1], function(x){ return x.data[z[0]]; }]; })).concat(g.status ? [[genRef ? "상태(기준일)" : "상태", function(x){ return genStatus(def, x.data); }]] : []).concat(issOn ? [["이상 사유", function(x){ return recIssues(key, x).map(function(i){ return issueCat(i.t) + ": " + i.t; }).join(" / "); }]] : []), list); } finally { genRef = ""; } };
    if ($("#gAdd")) $("#gAdd").onclick = function(){ openRecord(c, defKey, null, rer); };
    genRef = "";
  }
  function fileSafeExt(name){ return ((String(name).split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "")) || "bin"; }
  async function uploadRecFile(c, def, x, file){
    var path = c.id + "/" + def.menu + "/" + x.id + "/" + Date.now().toString(36) + "." + fileSafeExt(file.name);
    var up = await sb.storage.from(BUCKET).upload(path, file, { upsert: false, contentType: file.type || "application/octet-stream" });
    if (up.error) throw up.error;
    var files = (x.data.files || []).concat([{ path: path, name: file.name, size: file.size, at: todayStr(), by: me.name }]);
    var data = Object.assign({}, x.data, { files: files });
    var r = await sb.from("portal_records").update({ data: data, updated_by: me.email, updated_at: new Date().toISOString() }).eq("id", x.id).select("*");
    if (r.error || !r.data || !r.data.length) throw new Error(errMsg(r));
    Object.assign(x, r.data[0]);
  }
  async function openFile(path){
    var r = await sb.storage.from(BUCKET).createSignedUrl(path, 600);
    if (r.error || !r.data){ alert("파일을 열지 못했습니다: " + (r.error ? r.error.message : "")); return; }
    window.open(r.data.signedUrl, "_blank", "noopener");
  }
  /* =====================================================================
     연계 이력 + 법정 한도·사용 기한 (휴가 · 휴직 · 근로시간 단축)
     한도·기한 값은 LEAVE_LIMITS 한 곳에서 관리합니다. 법이 바뀌면 여기만 고치면 됩니다.
     육아휴직·휴직 기간은 일수가 아니라 달력(역) 기준 개월로 셉니다(고용노동부 여성고용정책과-326, 2020.1.16.).
     ===================================================================== */
  var LEAVE_LIMITS = {
    spouse: { cut: "2025-02-23", days: 20, within: 120, split: 3, daysOld: 10, withinOld: 90, splitOld: 1, preFrom: "2026-09-18", preDays: 50 },   // 배우자 출산휴가(출산 건별, 다태아 가산 없음)
    maternity: { single: 90, multi: 120, preterm: 100, postSingle: 45, postMulti: 60 },   // 출산전후휴가(달력일, 출산 후 확보 일수)
    parental: { baseMonths: 12, extMonths: 6, splits: 3, age: 9, grade: 9 },   // 육아휴직: 자녀 1명당 12개월(요건 충족 시 +6개월), 분할 3회 · 만 8세 이하 또는 초2 이하
    shortLeave: { from: "2026-08-20", units: [7, 14], perYear: 1 },           // 단기 육아휴직: 자녀별 연 1회, 1주 또는 2주, 총 기간에 포함·분할 횟수 미포함
    shortChild: { baseMonths: 12, maxMonths: 36, age: 13, grade: 13 },        // 육아기 근로시간 단축: 12개월 + 미사용 육아휴직 2배 가산(최대 36개월) · 만 12세 이하 또는 초6 이하
    family: { total: 90, leave: 10 },                                         // 가족돌봄: 휴직+휴가 연 90일, 그중 휴가 연 10일
    infertility: { days: 6, daysOld: 3, cutYear: 2025, paid: 4, paidOld: 2, paidCut: "2026-11-27" },   // 난임치료휴가(연)
    period: { types: ["질병휴직", "무급휴직", "기타휴직"], months: 12 }         // 재직 중 종류별 누적 1년 미만
  };
  var PL_TYPES = ["육아휴직", "단기 육아휴직", "임신 중 육아휴직", "배우자 임신 중 육아휴직"];
  var PRIOR_V = "입사 전(타사)";   // 입사 전 다른 회사에서 쓴 기간: 한도 계산에만 넣고 알림·통계·메일에서는 뺀다
  var LINK_GROUPS = [
    ["모성·육아", ["출산전후휴가", "유산·사산휴가", "배우자 유산·사산휴가", "배우자 출산휴가", "태아검진휴가", "육아휴직", "단기 육아휴직", "임신 중 육아휴직", "배우자 임신 중 육아휴직", "육아기 근로시간 단축", "임신기 근로시간 단축"]],
    ["가족돌봄", ["가족돌봄휴가", "가족돌봄휴직", "가족돌봄 근로시간 단축"]],
    ["병가·질병휴직", ["병가", "질병휴직"]],
    ["난임치료", ["난임치료휴가"]],
    ["무급휴직", ["무급휴직"]], ["기타휴직", ["기타휴직"]]
  ];
  var LINK_SRC = [["leave.status", "leave", "leave", "휴가"], ["absence.status", "absence", "absence", "휴직"], ["att.worktypes", "att", "worktypes", "단축근무"]];
  function recType(key, d){
    if (key === "att.worktypes"){ if ((d.list || "worktype") !== "worktype" || wtTypes(d).indexOf(SHORT_T) < 0) return ""; return shortReason(d) + " 근로시간 단축"; }
    return d.type || "";
  }
  function linkGroupOf(t){ for (var i = 0; i < LINK_GROUPS.length; i++) if (LINK_GROUPS[i][1].indexOf(t) >= 0) return LINK_GROUPS[i]; return null; }
  function linkReady(){ return LINK_SRC.every(function(s){ return S.recs[s[0]] || (S.linkTried && S.linkTried[s[0]]); }); }
  async function loadLinked(){
    S.linkTried = S.linkTried || {};
    for (var i = 0; i < LINK_SRC.length; i++){ var s = LINK_SRC[i]; if (S.recs[s[0]] || S.linkTried[s[0]]) continue; S.linkTried[s[0]] = true; if (!can(s[0], "read")) continue; try { await loadRecs(s[1], s[0].split(".")[1]); } catch(e){} }
    issReset();
  }
  function pRecs(key, name, types){
    return (S.recs[key] || []).filter(function(x){ var d = x.data || {}; return String(d.target || "").trim() === name && types.indexOf(recType(key, d)) >= 0; });
  }
  // 같은 구분·같은 기간이 두 번 들어간 기록은 한도 계산에서 한 번만 센다
  function uRecs(key, name, types){ var seen = {}; return pRecs(key, name, types).filter(function(x){ var d = x.data, k = [recType(key, d), d.start, d.end].join("|"); if (seen[k]) return false; seen[k] = 1; return true; }).sort(function(a, b){ return String(a.data.start || "").localeCompare(String(b.data.start || "")); }); }
  function sameRec(a, d){ return a === d || (a.type === d.type && a.start === d.start && a.end === d.end); }
  function linkedRows(name, types){
    var out = [];
    LINK_SRC.forEach(function(s){ pRecs(s[0], name, types).forEach(function(x){ out.push({ key: s[0], cat: s[1], defKey: s[2], catName: s[3], rec: x, type: recType(s[0], x.data) }); }); });
    return out.sort(function(a, b){ return String(a.rec.data.start || "").localeCompare(String(b.rec.data.start || "")); });
  }
  function dT(s){ return /^\d{4}-\d{2}-\d{2}$/.test(s || "") ? Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) : NaN; }
  function dS(t){ var d = new Date(t); return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate()); }
  function calDays(a, b){ var x = dT(a), y = dT(b); return isNaN(x) || isNaN(y) || y < x ? 0 : Math.round((y - x) / 864e5) + 1; }
  function bizDays(a, b){ var x = dT(a), y = dT(b || a); if (isNaN(x)) return 0; if (isNaN(y) || y < x) y = x; var n = 0; for (var t = x; t <= y; t += 864e5){ var w = new Date(t).getUTCDay(); if (w !== 0 && w !== 6) n++; } return n; }
  function lvDays(d){ var n = parseFloat(d.days); return n > 0 ? n : bizDays(d.start, d.end); }
  function abEnd(d){ return d.end || (d.return_date ? addDay(d.return_date, -1) : (d.prior && +d.days > 0 && d.start ? addDay(d.start, +d.days - 1) : "")); }
  function abEndOrToday(d){ var e = abEnd(d); return e || (d.start && d.start <= todayStr() ? todayStr() : d.start); }
  function abDays(d){ return calDays(d.start, abEndOrToday(d)); }
  function fmtN(n){ return String(Math.round(n * 10) / 10); }
  function nm(d){ return String(d.target || "").trim(); }
  function near(a, b, days){ return Math.abs(dT(a) - dT(b)) <= days * 864e5; }
  function kidsOf(list){ var n = 1; list.forEach(function(x){ var m = (x.data || x).multi || ""; if (/세쌍둥이/.test(m)) n = Math.max(n, 3); else if (/쌍둥이|다태아/.test(m)) n = Math.max(n, 2); }); return n; }
  function kidsLabel(n){ return n >= 3 ? "세쌍둥이 이상" : n === 2 ? "쌍둥이" : ""; }
  /* --- 달력(역) 기준 개월 계산: 만 개월 수 + (1개월 미만 일수 ÷ 그 달의 총 일수) --- */
  function dim(y, m){ return new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); }
  function addMon(s, n){ var y = +s.slice(0, 4), m = +s.slice(5, 7) - 1 + n, d = +s.slice(8, 10); y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + "-" + pad(m + 1) + "-" + pad(Math.min(d, dim(y, m))); }
  function monEnd(a, m){ var t = addMon(a, m); return +t.slice(8, 10) < +a.slice(8, 10) ? t : addDay(t, -1); }   // 시작일부터 m개월이 끝나는 날(말일 보정)
  function monthSpan(a, b){
    if (isNaN(dT(a)) || isNaN(dT(b)) || b < a) return 0;
    var m = 0; while (monEnd(a, m + 1) <= b) m++;
    var last = m ? monEnd(a, m) : addDay(a, -1), rem = Math.round((dT(b) - dT(last)) / 864e5), nx = addDay(last, 1);
    return m + (rem > 0 ? rem / dim(+nx.slice(0, 4), +nx.slice(5, 7) - 1) : 0);
  }
  function fmtM(x){ if (x < 0) x = 0; var m = Math.floor(x + 1e-9), d = Math.round((x - m) * 30); if (d >= 30){ m++; d = 0; } return (m ? m + "개월" : "") + (d ? (m ? " " : "") + d + "일" : "") || "0일"; }
  function afterMonths(from, x){ var m = Math.floor(x + 1e-9), base = addMon(from, m), d = Math.round((x - m) * dim(+base.slice(0, 4), +base.slice(5, 7) - 1)); return addDay(base, d - 1); }

  /* --- 자녀(출산) 묶음: 실제 출산일 > 출산 예정일 > 출산휴가 시작일 순으로 기준일을 잡고 150일 안은 같은 출산으로 봄 --- */
  function childrenOf(name){
    var pts = [];
    function add(x, real, due, fallback){ var b = real || due || fallback; if (b) pts.push({ date: b, real: real || "", due: due || "", rec: x }); }
    pRecs("leave.status", name, ["출산전후휴가"]).forEach(function(x){ add(x, x.data.birth, x.data.due_date, x.data.start); });
    pRecs("leave.status", name, ["배우자 출산휴가"]).forEach(function(x){ add(x, x.data.birth, x.data.due_date, x.data.start); });
    pRecs("absence.status", name, PL_TYPES).forEach(function(x){ add(x, x.data.birth, x.data.due_date, ""); });
    pRecs("att.worktypes", name, ["육아기 근로시간 단축", "임신기 근로시간 단축"]).forEach(function(x){ add(x, x.data.birth, x.data.due_date, ""); });
    pts.sort(function(a, b){ return a.date.localeCompare(b.date); });
    var out = [];
    pts.forEach(function(p){ var c = out[out.length - 1];
      if (!c || !near(p.date, c.first, 150)){ c = { first: p.date, real: "", due: "", recs: [] }; out.push(c); }
      c.recs.push(p.rec); if (p.real && !c.real) c.real = p.real; if (p.due && !c.due) c.due = p.due; });
    out.forEach(function(c, i){ c.ref = c.real || c.due || c.first; c.key = c.first; c.est = !c.real; c.kids = kidsOf(c.recs); c.no = i + 1;
      c.nick = c.recs.reduce(function(a, x){ return a || x.data.child_name || ""; }, "");
      c.dateLabel = c.real ? c.real + " 출생" : c.due ? c.due + " 출산 예정" : c.first + "경(출산휴가 시작일 기준)";
      c.tag = "자녀" + c.no + (c.nick ? "(" + c.nick + ")" : ""); c.label = c.tag + " · " + c.dateLabel + (c.kids > 1 ? " · " + kidsLabel(c.kids) : ""); });
    return out;
  }
  function childFor(name, d, kids){
    var own = d.birth || d.due_date || "", hit = null;
    if (own){ kids.forEach(function(c){ if (near(c.first, own, 150) || near(c.ref, own, 150)) hit = c; }); if (hit) return hit; }
    var st = d.start || ""; kids.forEach(function(c){ if (c.ref <= addDay(st, 60) || c.first <= addDay(st, 60)) hit = c; });   // 시작 60일 뒤까지의 가장 최근 출산
    return hit;
  }
  function childForRow(name, key, d, kids){   // 연계 이력의 줄마다 자녀 찾기
    var t = recType(key, d);
    if (/유산·사산|난임/.test(t)) return null;
    if (t === "임신기 근로시간 단축" || t === "태아검진휴가" || /임신 중 육아휴직/.test(t)){ var own = d.due_date || d.birth, hit = null; if (own) return childFor(name, d, kids);
      kids.forEach(function(c){ if (!hit && c.ref >= (d.start || "") && dT(c.ref) - dT(d.start) <= 300 * 864e5) hit = c; }); return hit; }
    return childFor(name, d, kids);
  }
  // 사용 기한: 「만 n세 생일 전날」과 「출생연도+n년 2월 말(학년 말)」 중 늦은 날
  function childDeadline(ref, age, grade){
    if (isNaN(dT(ref))) return "";
    var y = +ref.slice(0, 4), md = ref.slice(4), bday = (y + age) + (md === "-02-29" ? "-03-01" : md), a = addDay(bday, -1);
    var gy = y + grade, feb = gy + "-02-" + pad(dim(gy, 1));
    return a > feb ? a : feb;
  }

  /* --- 배우자 출산휴가: 출산 건별 누적 --- */
  function spouseInfo(d){
    var L = LEAVE_LIMITS.spouse, l = uRecs("leave.status", nm(d), ["배우자 출산휴가"]);
    var cl = [], cur = null;
    l.forEach(function(x){ var e = x.data, b = e.birth || "";
      if (cur && ((b && cur.birth && b === cur.birth) || (!(b && cur.birth) && dT(e.start) - dT(cur.first) <= 150 * 864e5))){ cur.list.push(x); if (b) cur.birth = b; if (e.due_date) cur.due = e.due_date; }
      else { cur = { birth: b, due: e.due_date || "", first: e.start || "", list: [x] }; cl.push(cur); } });
    var c = cl.filter(function(k){ return k.list.some(function(x){ return sameRec(x.data, d); }); })[0] || cl[cl.length - 1]; if (!c) return null;
    var ref = c.birth || c.first, isNew = ref >= L.cut;
    var limit = isNew ? L.days : L.daysOld, used = c.list.reduce(function(a, x){ return a + lvDays(x.data); }, 0);
    var due = ref ? addDay(ref, isNew ? L.within : L.withinOld) : "", last = c.list.reduce(function(a, x){ var e = x.data.end || x.data.start || ""; return e > a ? e : a; }, "");
    return { birth: c.birth, expect: c.due, ref: ref, isNew: isNew, limit: limit, used: used, remain: Math.max(0, limit - used), over: used > limit, due: due, expired: due && due < todayStr(), late: due && last > due,
      from: c.due && todayStr() >= L.preFrom ? addDay(c.due, -L.preDays) : "", n: c.list.length, split: isNew ? L.split : L.splitOld, list: c.list, all: cl };
  }
  /* --- 출산전후휴가: 출산 건별(달력일) --- */
  function maternityOf(name, c, kids){
    var L = LEAVE_LIMITS.maternity, list = uRecs("leave.status", name, ["출산전후휴가"]).filter(function(x){ return childFor(name, x.data, kids) === c; }); if (!list.length) return null;
    var multi = c.kids > 1, pre = list.some(function(x){ return x.data.preterm === "미숙아"; });
    var limit = multi ? L.multi : pre ? L.preterm : L.single, used = list.reduce(function(a, x){ return a + (calDays(x.data.start, x.data.end) || parseFloat(x.data.days) || 0); }, 0);
    var needPost = multi ? L.postMulti : L.postSingle;
    var post = c.real ? list.reduce(function(a, x){ var s = x.data.start > c.real ? x.data.start : addDay(c.real, 1); return a + calDays(s, x.data.end); }, 0) : null;
    return { child: c, limit: limit, used: used, remain: Math.max(0, limit - used), over: used > limit, multi: multi, pre: pre, post: post, needPost: needPost, postShort: post != null && post < needPost, n: list.length };
  }
  function maternityInfo(d){ var name = nm(d), kids = childrenOf(name), c = childFor(name, d, kids); return c ? maternityOf(name, c, kids) : null; }
  /* --- 육아휴직: 자녀별 누적(개월 기준, 다태아는 자녀 수만큼) + 분할 횟수 + 단기 육아휴직 기준 + 사용 기한 --- */
  function parentalInfo(d){
    var L = LEAVE_LIMITS.parental, SL = LEAVE_LIMITS.shortLeave, name = nm(d), kids = childrenOf(name), g = {}, order = [], prevEnd = "", seq = 0;
    uRecs("absence.status", name, PL_TYPES).forEach(function(x){ var c = childFor(name, x.data, kids), k = c ? c.key : "";
      if (!k){ if (!seq || (prevEnd && dT(x.data.start) - dT(prevEnd) > 365 * 864e5)) seq++; prevEnd = abEnd(x.data) || x.data.start || prevEnd; k = "?" + seq; }   // 자녀 정보가 없으면 1년 넘게 떨어진 휴직은 다른 자녀로 추정
      if (!g[k]){ g[k] = { key: k, child: c, list: [], used: 0, ext: false, open: false }; order.push(k); }
      g[k].list.push(x); g[k].used += monthSpan(x.data.start, abEndOrToday(x.data)); if (x.data.ext6 === "대상") g[k].ext = true; if (!abEnd(x.data)) g[k].open = true; });
    order.sort();
    var out = order.map(function(k){ var c = g[k]; c.unknown = k.charAt(0) === "?"; c.kids = Math.max(c.child ? c.child.kids : 1, kidsOf(c.list));
      c.base = L.baseMonths * c.kids; c.extMax = (L.baseMonths + L.extMonths) * c.kids; c.total = c.ext ? c.extMax : c.base;
      c.remain = Math.max(0, c.base - c.used); c.remainExt = Math.max(0, c.extMax - c.used); c.remainNow = c.ext ? c.remainExt : c.remain;
      c.tag = c.unknown ? "자녀 미지정 " + k.slice(1) : c.child.tag; c.label = c.unknown ? c.tag : c.child.label;
      c.over = c.used > c.extMax + 1e-6; c.overBase = !c.ext && c.used > c.base + 1e-6;
      c.deadline = c.unknown ? "" : childDeadline(c.child.ref, L.age, L.grade); c.est = !c.unknown && c.child.est;
      c.lastEnd = c.list.reduce(function(a, x){ var e = abEnd(x.data) || ""; return e > a ? e : a; }, ""); c.late = c.deadline && c.lastEnd > c.deadline; c.expired = c.deadline && c.deadline < todayStr();
      // 분할 횟수: 일반 육아휴직만, 끊김 없이 이어진 연장은 1번
      var runs = []; c.list.filter(function(x){ return x.data.type === "육아휴직"; }).forEach(function(x){ var e = x.data, r = runs[runs.length - 1], end = abEndOrToday(e); if (r && dT(e.start) - dT(r.end) <= 864e5) { if (end > r.end) r.end = end; } else runs.push({ start: e.start, end: end }); });
      c.uses = runs.length; c.splitUsed = Math.max(0, runs.length - 1); c.splitOver = c.splitUsed > L.splits;
      // 단기 육아휴직 기준
      c.shorts = c.list.filter(function(x){ return x.data.type === "단기 육아휴직"; }).map(function(x){ var e = x.data, n = calDays(e.start, abEnd(e) || e.start), y = String(e.start || "").slice(0, 4), iss = [];
        if (SL.units.indexOf(n) < 0) iss.push("1주(7일) 또는 2주(14일) 단위가 아님(" + n + "일)");
        if (e.start && e.start < SL.from) iss.push("시행일(" + SL.from + ") 이전 사용");
        if (c.deadline && (abEnd(e) || e.start) > c.deadline) iss.push("자녀 사용 기한 이후");
        return { rec: x, days: n, year: y, issues: iss }; });
      var perY = {}; c.shorts.forEach(function(s){ perY[s.year] = (perY[s.year] || 0) + 1; }); c.shorts.forEach(function(s){ if (perY[s.year] > SL.perYear) s.issues.push(s.year + "년에 " + perY[s.year] + "회 사용(자녀별 연 1회)"); if (c.used > c.total + 1e-6) s.issues.push("육아휴직 총 기간 초과"); });
      c.shortYears = perY; c.shortIssue = c.shorts.some(function(s){ return s.issues.length; });
      c.mine = c.list.some(function(x){ return sameRec(x.data, d); }); return c; });
    return { kids: out, cur: out.filter(function(c){ return c.mine; })[0] || null };
  }
  /* --- 육아기 근로시간 단축: 자녀별 사용 개월 --- */
  function shortWorkOf(name, c, kids){
    var list = uRecs("att.worktypes", name, ["육아기 근로시간 단축"]).filter(function(x){ var e = x.data; if (e.birth || e.due_date) return childFor(name, e, kids) === c; var hit = null; kids.forEach(function(k){ if (k.ref <= addDay(e.start || "", 30)) hit = k; }); return hit === c; });
    var used = list.reduce(function(a, x){ return a + monthSpan(x.data.start, abEndOrToday(x.data)); }, 0);
    return { list: list, used: used };
  }
  /* --- 가족돌봄: 회계연도(1.1~12.31)별 휴가 + 휴직 --- */
  function clipDays(d, y){ var s = d.start, e = abEndOrToday(d); if (!s) return 0; var a = s < y + "-01-01" ? y + "-01-01" : s, b = e > y + "-12-31" ? y + "-12-31" : e; return calDays(a, b); }
  function familyInfo(d){
    var L = LEAVE_LIMITS.family, name = nm(d), ys = {}, cy = todayStr().slice(0, 4);
    function yr(y){ return ys[y] || (ys[y] = { y: y, lv: 0, ab: 0 }); } yr(cy);
    uRecs("leave.status", name, ["가족돌봄휴가"]).forEach(function(x){ var y = String(x.data.start || "").slice(0, 4); if (y) yr(y).lv += lvDays(x.data); });
    uRecs("absence.status", name, ["가족돌봄휴직"]).forEach(function(x){ var s = String(x.data.start || "").slice(0, 4), e = String(abEnd(x.data) || todayStr()).slice(0, 4); if (!s) return; for (var y = +s; y <= +e; y++){ var n = clipDays(x.data, String(y)); if (n) yr(String(y)).ab += n; } });
    var list = Object.keys(ys).sort().map(function(y){ var o = ys[y]; o.total = o.lv + o.ab; o.remain = Math.max(0, L.total - o.total); o.lvRemain = Math.max(0, Math.min(L.leave - o.lv, L.total - o.total)); return o; });
    return { years: list, cur: ys[cy] };
  }
  /* --- 난임치료휴가: 회계연도별 --- */
  function infertInfo(d){
    var L = LEAVE_LIMITS.infertility, name = nm(d), ys = {}, cy = todayStr().slice(0, 4);
    function yr(y){ return ys[y] || (ys[y] = { y: y, used: 0, n: 0, limit: +y < L.cutYear ? L.daysOld : L.days }); } yr(cy);
    uRecs("leave.status", name, ["난임치료휴가"]).forEach(function(x){ var y = String(x.data.start || "").slice(0, 4); if (!y) return; var o = yr(y); o.used += lvDays(x.data); o.n++; });
    var list = Object.keys(ys).sort().map(function(y){ var o = ys[y]; o.remain = Math.max(0, o.limit - o.used); return o; });
    var paidCap = todayStr() >= L.paidCut ? L.paid : L.paidOld;
    return { years: list, cur: ys[cy], paidCap: paidCap, paidUsed: Math.min(ys[cy].used, paidCap) };
  }
  /* --- 질병휴직 · 무급휴직 · 기타휴직: 재직 중 종류별 누적 1년 미만 --- */
  function periodInfo(d){
    var L = LEAVE_LIMITS.period, l = uRecs("absence.status", nm(d), [d.type]), runs = [];
    l.forEach(function(x){ var e = x.data, r = runs[runs.length - 1], end = abEndOrToday(e) || "";
      if (r && e.start && r.end && dT(e.start) - dT(r.end) <= 864e5){ r.list.push(x); if (end > r.end) r.end = end; }
      else runs.push({ start: e.start || "", end: end, list: [x] }); });
    var used = 0; runs.forEach(function(r, i){ r.no = i + 1; r.months = monthSpan(r.start, r.end); used += r.months; r.mine = r.list.some(function(x){ return sameRec(x.data, d); }); });
    return { runs: runs, used: used, limit: L.months, remain: Math.max(0, L.months - used), over: used >= L.months - 1e-6 };
  }
  function limitKind(t){ return t === "배우자 출산휴가" ? "spouse" : t === "출산전후휴가" ? "maternity" : PL_TYPES.indexOf(t) >= 0 ? "parental" : t === "가족돌봄휴가" || t === "가족돌봄휴직" ? "family" : t === "난임치료휴가" ? "infert" : LEAVE_LIMITS.period.types.indexOf(t) >= 0 ? "period" : ""; }
  function limitShort(d){
    var k = limitKind(d.type || ""); if (!k || !nm(d)) return "";
    function b(txt, cls){ return '<span class="badge ' + (cls || "neutral") + '">' + txt + '</span>'; }
    function h(txt){ return ' <span class="hint" style="font-size:11.5px">' + txt + '</span>'; }
    if (k === "spouse"){ var s = spouseInfo(d); if (!s) return ""; return b("잔여 " + fmtN(s.remain) + "/" + s.limit + "일", s.over ? "danger" : s.remain ? "good" : "neutral") + (s.due ? (s.expired ? ' ' + b("기한 경과", "neutral") + h(esc(s.due)) : h("~" + esc(s.due))) : '') + (s.late ? ' ' + b("기한 초과 사용", "danger") : ''); }
    if (k === "maternity"){ var mt = maternityInfo(d); if (!mt) return ""; return b("잔여 " + mt.remain + "/" + mt.limit + "일", mt.over ? "danger" : "good") + (mt.multi ? ' ' + b("다태아", "info") : mt.pre ? ' ' + b("미숙아", "info") : '') + (mt.postShort ? ' ' + b("산후 " + mt.post + "/" + mt.needPost + "일", "danger") : ''); }
    if (k === "parental"){ var p = parentalInfo(d).cur; if (!p) return ""; var mine = p.shorts.filter(function(z){ return sameRec(z.rec.data, d); })[0];
      return b("잔여 " + fmtM(p.remainNow) + " / 총 " + p.total + "개월", p.over ? "danger" : p.overBase ? "warn" : "good") + (p.kids > 1 ? ' ' + b(kidsLabel(p.kids), "info") : '') + (mine && mine.issues.length ? ' ' + b("단기 기준 확인", "danger") : '') + (p.splitOver ? ' ' + b("분할 초과", "danger") : '') + (p.unknown ? ' ' + b("자녀 미지정", "warn") : p.late ? ' ' + b("기한 초과", "danger") : p.expired ? ' ' + b("기한 경과", "neutral") + h(esc(p.deadline)) : h("~" + esc(p.deadline))); }
    if (k === "family"){ var f = familyInfo(d), y = String(d.start || "").slice(0, 4), o = f.years.filter(function(z){ return z.y === y; })[0] || f.cur; return b(o.y + " 잔여 " + fmtN(o.remain) + "/90일", o.total > 90 ? "danger" : "good"); }
    if (k === "period"){ var pr = periodInfo(d); return pr.over ? b("누적 " + fmtM(pr.used) + " · 1년 이상", "danger") : b("누적 " + fmtM(pr.used) + " · 잔여 " + fmtM(pr.remain), "neutral"); }
    var i = infertInfo(d), yy = String(d.start || "").slice(0, 4), io = i.years.filter(function(z){ return z.y === yy; })[0] || i.cur; return b(io.y + " 잔여 " + fmtN(io.remain) + "/" + io.limit + "일", io.used > io.limit ? "danger" : "good");
  }
  function limWrap(title, body, note){ return '<div class="lim"><div class="lim-h">' + title + '</div>' + body + (note ? '<div class="lim-n">' + note + '</div>' : '') + '</div>'; }
  function limStat(label, val, cls){ return '<div class="lim-s' + (cls ? " " + cls : "") + '"><span>' + label + '</span><b>' + val + '</b></div>'; }
  function limitCard(d){
    var k = limitKind(d.type || ""); if (!k || !nm(d) || k === "parental") return "";   // 육아휴직은 자녀 카드(childCards)에서 보여 줌
    var wrap = limWrap, stat = limStat;
    if (k === "spouse"){ var s = spouseInfo(d); if (!s) return ""; var SL = LEAVE_LIMITS.spouse;
      return wrap("배우자 출산휴가 한도·기한 · " + (s.birth ? "출산일 " + esc(s.birth) + (s.expect && s.expect !== s.birth ? " (예정 " + esc(s.expect) + ")" : "") : "출산일 미입력(첫 사용일 " + esc(s.ref) + " 기준 추정)"),
        '<div class="lim-g">' + stat("법정 일수", s.limit + "일") + stat("사용", fmtN(s.used) + "일 (" + s.n + "번)") + stat("잔여", fmtN(s.remain) + "일", s.over ? "bad" : s.remain ? "ok" : "") + stat("사용 기한", s.due ? esc(s.due) + (s.expired ? " (경과)" : "") : "-", (s.expired && s.remain) || s.late ? "bad" : "") + '</div>',
        "출산일 " + SL.cut + " 이후 " + SL.days + "일·출산 후 " + SL.within + "일 이내·" + SL.split + "회 분할, 그 전 " + SL.daysOld + "일·" + SL.withinOld + "일 이내 기준(" + SL.preFrom + "부터 출산 예정일 " + SL.preDays + "일 전부터 사용 가능" + (s.from ? ": " + esc(s.from) + "부터" : "") + "). 다태아 가산은 없습니다. 분할 " + Math.max(0, s.n - 1) + "회 사용(최대 " + s.split + "회)." +
        (s.late ? " <b>사용 기한 뒤에 쓴 기록이 있습니다.</b>" : "") + (s.over ? " <b>법정 일수를 넘었습니다. 기록을 확인하세요.</b>" : "") + (s.all.length > 1 ? " 이 근로자의 출산 건 " + s.all.length + "건 중 현재 건 기준입니다." : "")); }
    if (k === "maternity"){ var mt = maternityInfo(d); if (!mt) return ""; var ML = LEAVE_LIMITS.maternity, c0 = mt.child;
      return wrap("출산전후휴가 한도 · " + esc(c0.label),
        '<div class="lim-g">' + stat("법정 일수", mt.limit + "일") + stat("사용", mt.used + "일 (" + mt.n + "번)") + stat("잔여", mt.remain + "일", mt.over ? "bad" : mt.remain ? "ok" : "") + stat("출산 후 확보", mt.post == null ? "출산일 입력 필요" : mt.post + "일 / " + mt.needPost + "일 이상", mt.postShort ? "bad" : mt.post != null ? "ok" : "") + '</div>',
        "단태아 " + ML.single + "일(출산 후 " + ML.postSingle + "일 이상), 다태아 " + ML.multi + "일(출산 후 " + ML.postMulti + "일 이상), 미숙아 " + ML.preterm + "일. 달력일 기준이며 출산일은 일수에서 제외합니다." + (mt.postShort ? " <b>출산 후 일수가 부족합니다. 종료일을 확인하세요.</b>" : "") + (mt.over ? " <b>법정 일수를 넘었습니다. 다태아·미숙아이면 해당 칸을 선택하세요.</b>" : "") + (c0.est ? " 실제 출산일을 입력하면 출산 후 일수와 이후 육아휴직·단축 기한이 정확해집니다." : "")); }
    if (k === "family"){ var f = familyInfo(d);
      return wrap("가족돌봄 한도 · 회계연도(1.1~12.31)별",
        '<table class="rec compact lim-t"><thead><tr><th>연도</th><th>가족돌봄휴가</th><th>가족돌봄휴직</th><th>합계</th><th>잔여 (연 90일)</th><th>휴가 잔여 (연 10일)</th></tr></thead><tbody>' + f.years.map(function(o){
          return '<tr class="' + (o === f.cur ? "cur" : "") + '"><td>' + o.y + '</td><td>' + fmtN(o.lv) + '일</td><td>' + o.ab + '일</td><td>' + fmtN(o.total) + '일</td><td><b>' + fmtN(o.remain) + '일</b></td><td>' + fmtN(o.lvRemain) + '일</td></tr>'; }).join("") + '</tbody></table>',
        "가족돌봄휴직은 연 90일이며 가족돌봄휴가(연 10일) 사용일을 포함합니다. 잔여는 올해(" + f.cur.y + ") 기준입니다."); }
    if (k === "period"){ var pr = periodInfo(d);
      return wrap(esc(d.type) + " 누적 기간 · 재직 중 총 1년 미만",
        '<div class="lim-g">' + stat("기준", "누적 1년(12개월) 미만") + stat("누적 사용", fmtM(pr.used), pr.over ? "bad" : "") + stat("잔여", pr.over ? "없음" : fmtM(pr.remain), pr.over ? "bad" : "ok") + stat("사용 횟수", pr.runs.length + "회") + '</div>' +
        '<table class="rec compact lim-t" style="margin-top:8px"><thead><tr><th>회차</th><th>기간</th><th>개월</th><th>기록 수</th></tr></thead><tbody>' + pr.runs.map(function(r){ return '<tr class="' + (r.mine ? "cur" : "") + '"><td>' + r.no + '회차</td><td>' + esc(r.start + " ~ " + r.end) + '</td><td>' + fmtM(r.months) + '</td><td>' + r.list.length + '건' + (r.list.length > 1 ? ' <span class="hint">(연장 포함)</span>' : '') + '</td></tr>'; }).join("") + '</tbody></table>',
        "질병휴직·무급휴직·기타휴직은 재직 기간 중 종류별 누적 기간이 1년 미만이어야 합니다. 기간은 달력 기준 개월로 세며(1개월 미만 일수는 그 달의 일수로 나눔), 끊김 없이 이어진 연장 기록은 한 회차로 묶어 보여 줍니다." + (pr.over ? " <b>누적 기간이 1년 이상입니다. 기록 또는 승인 사유를 확인하세요.</b>" : "")); }
    var i = infertInfo(d);
    return wrap("난임치료휴가 한도 · 회계연도(1.1~12.31)별",
      '<table class="rec compact lim-t"><thead><tr><th>연도</th><th>사용</th><th>횟수</th><th>한도</th><th>잔여</th></tr></thead><tbody>' + i.years.map(function(o){
        return '<tr class="' + (o === i.cur ? "cur" : "") + '"><td>' + o.y + '</td><td>' + fmtN(o.used) + '일</td><td>' + o.n + '회</td><td>' + o.limit + '일</td><td><b>' + fmtN(o.remain) + '일</b></td></tr>'; }).join("") + '</tbody></table>',
      "연 6일(2024년까지 3일). 올해 유급 한도 " + i.paidCap + "일 중 " + fmtN(i.paidUsed) + "일 사용(" + LEAVE_LIMITS.infertility.paidCut + "부터 유급 4일, 그 전 2일).");
  }
  /* --- 자녀 카드: 자녀별 총 사용 가능 기간(누르면 산정 근거) --- */
  function childCards(name, d, key){
    if (!name) return "";
    var kids = childrenOf(name), pi = parentalInfo(d || { target: name }), PL = LEAVE_LIMITS.parental, SW = LEAVE_LIMITS.shortChild, SP = LEAVE_LIMITS.spouse, ML = LEAVE_LIMITS.maternity, cur = d ? childForRow(name, key || "", d, kids) : null, today = todayStr();
    function chip(cls, title, big, sub, lines, due, gone){
      return '<details class="cc ' + cls + (gone ? " gone" : "") + '"><summary><span class="cc-t">' + title + '</span><b>' + big + '</b>' + (sub ? '<small>' + sub + '</small>' : '') +
        (due ? '<small class="cc-d">기한 ' + esc(due) + (gone ? ' <span class="badge neutral">경과</span>' : '') + '</small>' : '') + '</summary><ul>' + lines.map(function(l){ return '<li>' + l + '</li>'; }).join("") + '</ul></details>'; }
    function priorTag(x){ return x.data.prior ? "입사 전 " : ""; }
    function addBtns(ref){
      var b = [];
      if (can("absence.status", "write")) b.push('<button type="button" class="btn sm ghost" data-addprior="absence" data-b="' + esc(ref || "") + '">+ 입사 전 육아휴직</button>');
      if (can("att.worktypes", "write")) b.push('<button type="button" class="btn sm ghost" data-addprior="worktypes" data-b="' + esc(ref || "") + '">+ 입사 전 육아기 단축</button>');
      return b.length ? '<span class="kid-a">' + b.join("") + '</span>' : '';
    }
    var cards = kids.map(function(c){
      var chips = [], p = pi.kids.filter(function(z){ return z.child && z.child.key === c.key; })[0], mt = maternityOf(name, c, kids);
      if (mt) chips.push(chip(mt.over || mt.postShort ? "bad" : "", "출산전후휴가", "총 " + mt.limit + "일", "사용 " + mt.used + "일 · 잔여 " + mt.remain + "일", [
        (mt.multi ? "<b>다태아 " + ML.multi + "일</b>" : mt.pre ? "<b>미숙아 " + ML.preterm + "일</b>" : "<b>단태아 " + ML.single + "일</b>") + " 적용 (단태아 " + ML.single + "일 · 다태아 " + ML.multi + "일 · 미숙아 " + ML.preterm + "일)",
        "출산 후 " + mt.needPost + "일 이상 확보 필요 → " + (mt.post == null ? "실제 출산일 입력 후 계산" : "현재 " + mt.post + "일" + (mt.postShort ? " <b>(부족)</b>" : "")),
        "사용 " + mt.used + "일(" + mt.n + "번, 달력일·출산일 제외) → 잔여 " + mt.remain + "일" + (mt.over ? " <b>(법정 일수 초과)</b>" : "") ]));
      var sl = uRecs("leave.status", name, ["배우자 출산휴가"]).filter(function(x){ return childFor(name, x.data, kids) === c; });
      if (sl.length){ var s = spouseInfo(sl[0].data); if (s) chips.push(chip(s.over || s.late ? "bad" : "", "배우자 출산휴가", "총 " + s.limit + "일", "사용 " + fmtN(s.used) + "일 · 잔여 " + fmtN(s.remain) + "일", [
        "출산일 " + SP.cut + " 이후 <b>" + SP.days + "일</b>(그 전 " + SP.daysOld + "일) · 다태아 가산 없음",
        "사용 기한: 출산 후 " + (s.isNew ? SP.within : SP.withinOld) + "일 이내 → <b>" + esc(s.due || "-") + "</b>" + (s.expired ? " <b>· 기한 경과" + (s.remain > 0 ? ", 남은 " + fmtN(s.remain) + "일은 사용할 수 없습니다" : "") + "</b>" : "") + (s.late ? " <b>· 기한 뒤 사용 기록 있음</b>" : ""),
        "분할 " + Math.max(0, s.n - 1) + "회 사용 / 최대 " + s.split + "회",
        "사용 " + fmtN(s.used) + "일 → 잔여 " + fmtN(s.remain) + "일" ], s.due, s.expired)); }
      var plTotal = PL.baseMonths * c.kids, plUsed = 0, plRemain = plTotal, dl = childDeadline(c.ref, PL.age, PL.grade), plGone = dl && dl < today, priorPL = 0;
      if (p){ plTotal = p.total; plUsed = p.used; plRemain = p.remainNow; p.list.forEach(function(x){ if (x.data.prior) priorPL += monthSpan(x.data.start, abEndOrToday(x.data)); }); }
      var plLines = ["기본 " + PL.baseMonths + "개월 × 자녀 " + c.kids + "명" + (c.kids > 1 ? "(" + kidsLabel(c.kids) + ")" : "") + " = <b>" + (PL.baseMonths * c.kids) + "개월</b>",
        "6개월 연장(부모 모두 3개월 이상 사용 · 한부모 · 중증장애아동): " + (p && p.ext ? "<b>대상 → +" + (PL.extMonths * c.kids) + "개월</b>" : "해당 표시 없음 → +0 (대상이면 휴직 기록의 「육아휴직 6개월 연장」을 선택, 적용 시 총 " + ((PL.baseMonths + PL.extMonths) * c.kids) + "개월)"),
        "사용 " + fmtM(plUsed) + (p ? " (" + p.list.map(function(x){ return priorTag(x) + esc(x.data.type) + " " + fmtM(monthSpan(x.data.start, abEndOrToday(x.data))); }).join(", ") + ")" : "") + " → <b>잔여 " + fmtM(plRemain) + "</b>" + (plRemain > 0 && !plGone ? " · 오늘부터 이어 쓰면 " + afterMonths(today, plRemain) + "까지" : ""),
        priorPL ? "그중 <b>입사 전(타사) 사용 " + fmtM(priorPL) + "</b> — 고용24 「육아휴직/육아기 근로시간 단축 사용현황」 기준으로 입력한 기간입니다." : "입사 전(타사) 사용 이력 없음 — 이전 직장에서 쓴 기간이 있으면 「+ 입사 전 육아휴직」으로 입력하세요(고용24 사용현황 확인).",
        "기간은 달력 기준 개월로 셉니다(1개월 미만 일수는 그 달의 일수로 나눔 · 고용노동부 여성고용정책과-326). 예정된 휴직도 사용에 포함합니다.",
        "분할: 육아휴직 " + (p ? p.uses : 0) + "번 사용 → 분할 " + (p ? p.splitUsed : 0) + "회 / 최대 " + PL.splits + "회 (단기·임신 중 육아휴직은 횟수에서 제외, 입사 전 사용 포함)" + (p && p.splitOver ? " <b>(초과)</b>" : ""),
        "단기 육아휴직: 자녀별 연 1회, 1주 또는 2주 단위, 총 기간에 포함·분할 횟수 미포함(" + LEAVE_LIMITS.shortLeave.from + " 시행) → " + (p && p.shorts.length ? Object.keys(p.shortYears).sort().map(function(y){ return y + "년 " + p.shortYears[y] + "회"; }).join(", ") + " 사용" : "사용 없음") + (p ? p.shorts.filter(function(z){ return z.issues.length; }).map(function(z){ return " <b>[" + esc(z.rec.data.start) + ": " + z.issues.join(", ") + "]</b>"; }).join("") : ""),
        "사용 기한: 만 8세 이하 또는 초등학교 2학년 이하 → <b>" + esc(dl) + "</b>" + (c.est ? " (출산 예정일 기준 추정)" : "") + (plGone ? " <b>· 기한 경과 — 육아휴직은 더 사용할 수 없습니다" + (plRemain > 0 ? ". 미사용 " + fmtM(plRemain) + "은 육아기 근로시간 단축에 2배로 가산됩니다" : "") + "</b>" : "") + (p && p.late ? " <b>· 기한 뒤까지 잡힌 휴직 있음</b>" : "") ];
      chips.push(chip(p && (p.over || p.late || p.shortIssue || p.splitOver) ? "bad" : p && p.overBase ? "warn" : "", "육아휴직", "총 " + plTotal + "개월", "사용 " + fmtM(plUsed) + " · 잔여 " + fmtM(plRemain) + (plGone && plRemain > 0 ? " (사용 불가)" : ""), plLines, dl, plGone));
      var sw = shortWorkOf(name, c, kids), unusedPL = Math.max(0, plTotal - plUsed), add = Math.min(unusedPL * 2, SW.maxMonths * c.kids - SW.baseMonths * c.kids), swTotal = SW.baseMonths * c.kids + add, swRemain = Math.max(0, swTotal - sw.used), dl2 = childDeadline(c.ref, SW.age, SW.grade), swGone = dl2 && dl2 < today, priorSW = 0;
      sw.list.forEach(function(x){ if (x.data.prior) priorSW += monthSpan(x.data.start, abEndOrToday(x.data)); });
      chips.push(chip(sw.used > swTotal + 1e-6 ? "bad" : "", "육아기 근로시간 단축", "총 " + fmtM(swTotal), "사용 " + fmtM(sw.used) + " · 잔여 " + fmtM(swRemain) + (swGone && swRemain > 0 ? " (사용 불가)" : ""), [
        "기본 " + SW.baseMonths + "개월 × 자녀 " + c.kids + "명 = " + (SW.baseMonths * c.kids) + "개월",
        "미사용 육아휴직 " + fmtM(unusedPL) + "의 2배 가산 → <b>+" + fmtM(add) + "</b> (자녀 1명당 최대 " + SW.maxMonths + "개월). 육아휴직을 쓰면 그만큼 줄어듭니다.",
        "육아휴직 사용 기한(만 8세·초2)이 지났어도 쓰지 않은 육아휴직 기간은 2배로 가산합니다 — 법제처 법령해석 25-0311(2025): 가산 대상을 육아휴직을 신청할 수 있는 근로자로 한정하지 않음." + (plGone ? " <b>이 자녀는 육아휴직 기한이 지나 미사용 " + fmtM(unusedPL) + "이 확정되었습니다.</b>" : " 육아휴직 기한(" + esc(dl) + ") 전에는 육아휴직을 쓰면 가산이 줄어듭니다."),
        "사용 " + fmtM(sw.used) + "(" + sw.list.length + "건" + (priorSW ? ", 입사 전 " + fmtM(priorSW) + " 포함" : "") + ") → <b>잔여 " + fmtM(swRemain) + "</b>",
        "사용 기한: 만 12세 이하 또는 초등학교 6학년 이하 → <b>" + esc(dl2) + "</b>" + (c.est ? " (출산 예정일 기준 추정)" : "") + (swGone ? " <b>· 기한 경과</b>" : "") + " · 기한 전에 시작한 단축은 종료일까지 사용할 수 있습니다." ], dl2, swGone));
      return '<div class="kid' + (cur === c ? " cur" : "") + '"><div class="kid-h"><b>' + esc(c.tag) + '</b><span>' + esc(c.dateLabel) + (c.due && c.real && c.due !== c.real ? " (예정 " + esc(c.due) + ")" : "") + (c.kids > 1 ? ' · ' + kidsLabel(c.kids) : '') + '</span>' + addBtns(c.ref) + '</div><div class="kid-c">' + chips.join("") + '</div></div>';
    });
    pi.kids.filter(function(p){ return p.unknown; }).forEach(function(p){
      cards.push('<div class="kid"><div class="kid-h"><b>' + esc(p.tag) + '</b><span class="badge warn">자녀 정보 필요 · 기간으로 추정</span>' + addBtns("") + '</div><div class="kid-c">' + chip(p.over ? "bad" : p.overBase ? "warn" : "", "육아휴직", "총 " + p.total + "개월", "사용 " + fmtM(p.used) + " · 잔여 " + fmtM(p.remainNow), [
        "기본 " + PL.baseMonths + "개월 × 자녀 " + p.kids + "명 = " + p.base + "개월" + (p.ext ? " + 6개월 연장" : ""),
        "사용 " + fmtM(p.used) + " (" + p.list.map(function(x){ return priorTag(x) + esc(x.data.start) + "~" + esc(abEnd(x.data) || "진행 중"); }).join(", ") + ")",
        "<b>자녀 생년월일을 입력하면 자녀별로 다시 나누고 사용 기한을 계산합니다.</b> 지금은 1년 넘게 떨어진 휴직을 다른 자녀로 추정했습니다." ]) + '</div></div>'); });
    if (!cards.length) return "";
    return '<h4 style="margin:16px 0 6px;font-size:13px">자녀별 총 사용 가능 기간 <span class="hint" style="font-weight:400">· 항목을 누르면 산정 근거가 펼쳐집니다</span></h4><div class="kids">' + cards.join("") + '</div>';
  }
  /* 자녀 카드의 「+ 입사 전 …」 버튼: 그 근로자·그 자녀로 채운 입력 창을 연다 */
  function wirePriorBtns(m, d, reopen){
    $all("[data-addprior]", m).forEach(function(b){ b.onclick = async function(){
      await loadLinked();
      var kind = b.dataset.addprior, base = { target: nm(d), org: d.org || "", team: d.team || "", prior: PRIOR_V, birth: b.dataset.b || "" };
      if (/출산 예정/.test(b.closest(".kid").innerText) && !/출생/.test(b.closest(".kid").querySelector(".kid-h span").innerText)){ base.due_date = base.birth; delete base.birth; }
      if (kind === "absence") openRecord(catById("absence"), "absence", null, reopen, Object.assign(base, { type: "육아휴직" }));
      else openRecord(catById("att"), "worktypes", null, reopen, Object.assign(base, { type: SHORT_T, short_reason: "육아기" }));
    }; });
  }
  /* --- 임신기 근로시간 단축 가능 기간(출산 예정일 기준) --- */
  function shortDeadlineCard(d){
    var r = shortReason(d), name = nm(d); if (!name || r !== "임신기") return "";
    var kids = childrenOf(name), st = d.start || "", due2 = d.due_date || "";
    if (!due2){ var k2 = null; kids.forEach(function(k){ var due = k.due || k.real; if (due && due >= st && dT(due) - dT(st) <= 300 * 864e5 && !k2) k2 = k; }); if (k2) due2 = k2.due || k2.real; }
    if (!due2) return '<div class="lim"><div class="lim-h">임신기 근로시간 단축 가능 기간</div><div class="lim-n" style="margin-top:0">출산 예정일 정보가 없습니다. 이 기록의 「출산 예정일」을 입력하면 12주 이내·32주 이후 구간이 표시됩니다.</div></div>';
    var lmp = addDay(due2, -280), w12 = addDay(lmp, 84), w32 = addDay(lmp, 218);
    return '<div class="lim"><div class="lim-h">임신기 근로시간 단축 가능 기간 · 출산 예정일 ' + esc(due2) + '</div><div class="lim-g"><div class="lim-s"><span>임신 12주 이내</span><b>~ ' + esc(w12) + '</b></div><div class="lim-s"><span>임신 32주 이후</span><b>' + esc(w32) + ' ~ 출산</b></div></div>' +
      '<div class="lim-n">출산 예정일에서 역산한 값입니다(임신 후 84일까지, 218일부터). 진단서의 주수와 다르면 진단서를 따르고, 고위험 임신부는 전 기간 사용할 수 있습니다.</div></div>';
  }
  /* --- 연계 이력 표: 휴가 · 휴직 · 단축근무를 한 사람 기준으로 (모성·육아는 자녀 표기) --- */
  function linkedHtml(name, t, curId){
    var g = linkGroupOf(t); if (!g || !name) return "";
    var rows = linkedRows(name, g[1]); if (rows.length < 2 && !(rows.length === 1 && rows[0].rec.id !== curId)) return "";
    var withKid = g[0] === "모성·육아", kids = withKid ? childrenOf(name) : [], prev = null;
    return '<h4 style="margin:16px 0 6px;font-size:13px">' + esc(name) + ' 님의 ' + esc(g[0]) + ' 연계 이력 (총 ' + rows.length + '건) <span class="hint" style="font-weight:400">· 휴가 · 휴직 · 단축근무 통합, 줄을 누르면 그 기록이 열립니다</span></h4>' +
      '<div class="tbl-box" style="max-height:280px"><table class="rec compact" style="min-width:0"><thead><tr>' + (withKid ? '<th>자녀</th>' : '') + '<th>분류</th><th>구분</th><th>기간</th><th>일수</th><th>상태</th></tr></thead><tbody>' +
      rows.map(function(r){ var e = r.rec.data, days = r.key === "att.worktypes" ? "" : r.key === "absence.status" ? abDays(e) + "일" : (r.type === "출산전후휴가" ? (calDays(e.start, e.end) || fmtN(lvDays(e))) : fmtN(lvDays(e))) + "일";
        var c = withKid ? childForRow(name, r.key, e, kids) : null, sep = withKid && c && prev && c !== prev; if (c) prev = c;
        return '<tr class="clk' + (r.rec.id === curId ? " cur" : "") + (sep ? " kid-sep" : "") + '" data-lk="' + r.key + '|' + r.rec.id + '">' + (withKid ? '<td>' + (c ? '<span class="badge info" title="' + esc(c.dateLabel) + '">' + esc(c.tag) + '</span>' : '<span class="hint">-</span>') + '</td>' : '') +
          '<td><span class="badge neutral">' + r.catName + '</span></td><td>' + esc(r.type) + '</td><td>' + esc((e.start || "") + (e.end && e.end !== e.start ? " ~ " + e.end : "")) + '</td><td>' + days + '</td><td><span class="badge ' + stCls(pStatus(e)) + '">' + esc(pStatus(e)) + '</span></td></tr>'; }).join("") + '</tbody></table></div>';
  }
  function wireLinked(m, curId, after){
    $all("[data-lk]", m).forEach(function(tr){ tr.onclick = function(){
      var p = tr.dataset.lk.split("|"), src = LINK_SRC.filter(function(s){ return s[0] === p[0]; })[0], rec = (S.recs[p[0]] || []).filter(function(x){ return x.id === p[1]; })[0];
      if (!rec || rec.id === curId) return;
      if (src[0] === "att.worktypes") wtDetail(catById("att"), "worktypes", rec, after); else genDetail(catById(src[1]), src[2], rec, after);
    }; });
  }
  function ensureLinked(m, redraw){ if (!linkReady()) loadLinked().then(function(){ if (document.body.contains(m)) redraw(); }); }
  /* --- 실제 출산일·자녀 호칭을 입력하면 같은 자녀로 묶인 다른 기록에도 반영 --- */
  async function propagateChild(saved, old){
    var d = saved.data || {}, name = nm(d); if (!name) return; old = old || {};
    var birthNew = d.birth && d.birth !== old.birth, nickNew = d.child_name && d.child_name !== old.child_name; if (!birthNew && !nickNew) return;
    await loadLinked();
    var CH = ["출산전후휴가", "배우자 출산휴가", "유산·사산휴가", "배우자 유산·사산휴가", "육아기 근로시간 단축", "임신기 근로시간 단축"].concat(PL_TYPES), ref = d.due_date || d.birth || d.start, todo = [];
    LINK_SRC.forEach(function(s){ (S.recs[s[0]] || []).forEach(function(x){ var e = x.data || {}, t = recType(s[0], e);
      if (x.id === saved.id || nm(e) !== name || CH.indexOf(t) < 0) return;
      var own = e.due_date || e.birth || (/출산전후휴가|배우자 출산휴가/.test(t) ? e.start : ""); if (!own || !ref || !near(own, ref, 150)) return;
      var patch = {}; if (birthNew && e.birth !== d.birth) patch.birth = d.birth; if (nickNew && e.child_name !== d.child_name) patch.child_name = d.child_name;
      if (Object.keys(patch).length) todo.push({ x: x, t: t, patch: patch }); }); });
    if (!todo.length) return;
    if (!confirm(name + " 님의 같은 자녀로 보이는 다른 기록 " + todo.length + "건에도 " + [birthNew ? "실제 출산일(" + d.birth + ")" : "", nickNew ? "자녀 호칭(" + d.child_name + ")" : ""].filter(Boolean).join("·") + "을 반영할까요?\n\n" + todo.map(function(z){ return "· " + z.t + " " + (z.x.data.start || ""); }).join("\n") + "\n\n출산 예정일 값은 그대로 남습니다.")) return;
    var n = 0;
    for (var i = 0; i < todo.length; i++){ var x = todo[i].x, e = x.data, data = Object.assign({}, e, todo[i].patch);
      if (todo[i].patch.birth) data.content = (e.content ? e.content + "\n" : "") + todayStr() + " 출산일 반영: " + (e.birth ? "기존 " + e.birth : e.due_date ? "예정 " + e.due_date : "미입력") + " → 실제 " + d.birth;
      var r = await sb.from("portal_records").update({ data: data, updated_by: me.email, updated_at: new Date().toISOString() }).eq("id", x.id).select("*");
      if (!r.error && r.data && r.data.length){ Object.assign(x, r.data[0]); n++; } }
    toast(n + "건에 반영했습니다.");
  }
  /* --- 구분별 필수 항목(붉은 별표) · 관련 없는 항목(흐리게) --- */
  var REQ_COMMON = ["target", "org", "start", "end"], CHILD_F = ["due_date", "birth", "multi", "preterm", "ext6", "child_name", "short_why"];
  var REQ_FIELDS = {
    leave: { "출산전후휴가": ["due_date"], "배우자 출산휴가": ["birth"], "가족돌봄휴가": ["family"] },
    absence: { "육아휴직": ["birth", "return_date"], "단기 육아휴직": ["birth", "short_why", "return_date"], "임신 중 육아휴직": ["due_date", "return_date"], "배우자 임신 중 육아휴직": ["due_date", "return_date"], "가족돌봄휴직": ["family", "return_date"], "질병휴직": ["return_date"], "무급휴직": ["return_date"], "기타휴직": ["return_date"] }
  };
  var CHILD_TYPES = ["출산전후휴가", "배우자 출산휴가", "유산·사산휴가", "배우자 유산·사산휴가", "태아검진휴가", "수유시간"].concat(PL_TYPES);
  function reqInfo(defKey, type, prior){
    var m = REQ_FIELDS[defKey]; if (!m) return null;
    if (prior) return { req: ["target", "start"].concat(PL_TYPES.indexOf(type) >= 0 ? ["birth"] : []), dim: ["return_date", "return_doc", "email", "short_why"] };
    var req = REQ_COMMON.concat(m[type] || []), dim = [];
    if (type){ if (CHILD_TYPES.indexOf(type) < 0) dim = dim.concat(CHILD_F); else { if (PL_TYPES.indexOf(type) < 0) dim.push("ext6"); if (type !== "출산전후휴가") dim.push("preterm"); if (type !== "단기 육아휴직") dim.push("short_why"); }
      if (!/가족돌봄/.test(type)) dim.push("family");
      if (defKey === "leave" && type !== "출산전후휴가") dim = dim.concat(["return_date", "return_doc"]); }
    return { req: req, dim: dim.filter(function(k){ return req.indexOf(k) < 0; }) };
  }
  var WT_CHILD_F = ["short_reason", "prior", "birth", "due_date", "multi", "child_name", "family"];
  function wtReqInfo(isShort, reason, prior){
    if (!isShort) return { req: [], dim: [], hide: WT_CHILD_F };
    if (prior) return { req: ["short_reason", "start"].concat(reason === "육아기" ? ["birth"] : []), dim: ["weekly_hours"], hide: [] };
    var req = ["short_reason"], dim = [];
    if (reason === "육아기"){ req.push("birth"); dim = ["due_date", "family"]; }
    else if (reason === "임신기"){ req.push("due_date"); dim = ["birth", "family"]; }
    else if (reason === "가족돌봄"){ req.push("family"); dim = ["birth", "due_date", "multi", "child_name"]; }
    return { req: req, dim: dim, hide: [] };
  }
  function markRequired(m, defKey, d){
    var isWt = defKey === "worktypes", sel = $('#rf select[name="' + (isWt ? "short_reason" : "type") + '"]', m); if (!sel || (!isWt && !REQ_FIELDS[defKey])) return;
    if (isWt && !sel.value && d && wtHas(d, SHORT_T)){ var r0 = shortReason(d); if (r0 !== "기타") sel.value = r0; }
    var pr = $('#rf select[name="prior"]', m), bas = $('#rf [name="basis"]', m), basLb = bas ? bas.closest("label") : null, basTx = basLb ? basLb.childNodes[0].textContent : "";
    function draw(){
      var pv = pr ? pr.value : "";
      var info = isWt ? wtReqInfo($all('#rf input[name="type"]', m).some(function(c){ return c.checked && c.value === SHORT_T; }), sel.value, pv) : reqInfo(defKey, sel.value, pv);
      if (basLb) basLb.childNodes[0].textContent = pv ? "확인 근거(고용24 사용현황 등)" : basTx;
      $all("#rf label", m).forEach(function(lb){ var inp = lb.querySelector("input,select,textarea"); if (!inp || inp.type === "checkbox") return; var k = inp.name, old = lb.querySelector(".rq"); if (old) old.remove();
        lb.classList.toggle("dim", info.dim.indexOf(k) >= 0); if (info.hide) lb.style.display = info.hide.indexOf(k) >= 0 ? "none" : "";
        if (info.req.indexOf(k) >= 0 || (!isWt && k === "type")){ var s = document.createElement("span"); s.className = "rq"; s.textContent = " *"; s.title = "필수 항목"; lb.insertBefore(s, inp); } }); }
    sel.addEventListener("change", draw); if (pr) pr.addEventListener("change", draw); if (isWt) $all('#rf input[name="type"]', m).forEach(function(c){ c.addEventListener("change", draw); }); draw();
  }
  function missingRequired(def, defKey, data){
    var info = defKey === "worktypes" ? wtReqInfo(wtHas(data, SHORT_T), data.short_reason || "", data.prior) : reqInfo(defKey, data.type || "", data.prior); if (!info) return [];
    var miss = info.req.filter(function(k){ if (k === "birth" && (data.birth || data.due_date)) return false; return data[k] == null || data[k] === ""; });
    return miss.map(function(k){ return fLabel(def, k); });
  }

  /* =====================================================================
     소속·팀 변경 이력 (같은 이름 = 같은 사람, 동명이인은 이름 뒤 A/B로 구분하는 사내 규칙)
     ===================================================================== */
  var ISS = { cache: null };
  function issReset(){ ISS.cache = new Map(); }
  function memo(k, fn){ if (!ISS.cache) issReset(); if (ISS.cache.has(k)) return ISS.cache.get(k); var v = fn(); ISS.cache.set(k, v); return v; }
  function orgOf(d){ return [d.org || "", d.team || (d.org ? "" : d.dept || "")].filter(Boolean).join(" · "); }
  function personTimeline(name){
    return memo("tl|" + name, function(){
      var pts = [];
      LINK_SRC.forEach(function(s){ (S.recs[s[0]] || []).forEach(function(x){ var d = x.data || {};
        if (nm(d) !== name || !d.start || d.prior) return; if (s[0] === "att.worktypes" && (d.list || "worktype") !== "worktype") return;
        var o = orgOf(d); if (!o) return; pts.push({ id: x.id, date: d.start, org: o, sa: d.org || "", src: s[3], type: recType(s[0], d) || d.type || "", conf: d.org_changed || "", prev: d.org_prev || "" }); }); });
      pts.sort(function(a, b){ return a.date.localeCompare(b.date); });
      var ch = [], last = null;
      pts.forEach(function(p){ if (last && p.org !== last.org) ch.push({ from: last, to: p }); last = p; });
      return { pts: pts, changes: ch, cur: last };
    });
  }
  function orgHistHtml(name){
    if (!name) return "";
    var tl = personTimeline(name); if (!tl.changes.length) return "";
    var list = tl.changes.slice(-6);
    return '<div class="org-hist"><b>소속 변경 이력</b>' + (tl.changes.length > 6 ? '<span class="hint"> · 최근 6건</span>' : '') + '<ul>' + list.map(function(c){
      return '<li><span class="hint">' + esc(c.to.date) + '</span> ' + esc(c.from.org) + ' → <b>' + esc(c.to.org) + '</b> <span class="hint">(' + esc(c.to.src + " " + c.to.type) + (c.to.conf ? ' · ' + esc(c.to.conf) + ' 변경 확인' : '') + ')</span></li>'; }).join("") +
      '</ul><div class="hint" style="font-size:11.5px">현재 소속: <b>' + esc(tl.cur.org) + '</b> (가장 최근 기록 기준) · 이전 기록의 소속은 당시 값 그대로 둡니다.</div></div>';
  }
  function orgChangedBadge(name){ return name && personTimeline(name).changes.length ? ' <span class="badge neutral" title="소속·팀이 바뀐 이력이 있습니다">소속 변경</span>' : ''; }
  // 저장 전 확인: 같은 이름의 가까운 기록과 소속·팀이 다르면 동일 인물인지 묻는다. false 를 돌려주면 저장을 멈춘다.
  async function confirmOrgChange(defKey, x, data){
    if (["leave", "absence", "worktypes"].indexOf(defKey) < 0 || !nm(data) || data.prior) return true;
    if (x && (x.data.org || "") === (data.org || "") && (x.data.team || "") === (data.team || "")) return true;
    await loadLinked(); issReset();
    var o = orgOf(data); if (!o) return true;
    var pts = personTimeline(nm(data)).pts.filter(function(p){ return !x || p.id !== x.id; }); if (!pts.length) return true;
    var st = data.start || todayStr(), before = pts.filter(function(p){ return p.date <= st; }), ref = before.length ? before[before.length - 1] : pts[0];
    if (ref.org === o) return true;
    var ok = confirm("같은 이름(" + nm(data) + ")의 " + (before.length ? "직전" : "가장 가까운") + " 기록은 소속이 「" + ref.org + "」입니다(" + ref.date + " " + ref.src + " " + ref.type + ").\n지금 입력한 소속은 「" + o + "」입니다.\n\n" +
      "· 같은 사람의 소속·팀 변경이면 [확인] — 동일 인물로 묶고 변경 이력을 남깁니다.\n· 동명이인이면 [취소] — 저장하지 않습니다. 이름 뒤에 A/B를 붙여 구분한 뒤 다시 저장하세요.");
    if (!ok) return false;
    data.org_prev = ref.org; data.org_changed = todayStr();
    return true;
  }

  /* =====================================================================
     이상자 관리: 기록별 「위반」 · 「확인 필요」 사유
     ===================================================================== */
  function shortChildOf(d){
    var name = nm(d), kids = childrenOf(name); if (d.birth || d.due_date) return childFor(name, d, kids);
    var hit = null; kids.forEach(function(k){ if (k.ref <= addDay(d.start || "", 30)) hit = k; }); return hit;
  }
  function isActive(d){ var s = wtStatus(d); return s === "적용 중" || s === "예정"; }
  function recIssues(key, x){
    var d = x.data || {};
    return memo("is|" + x.id + "|" + (x.updated_at || ""), function(){
      var out = [], name = nm(d); function V(t){ out.push({ lv: "위반", t: t }); } function C(t){ out.push({ lv: "확인", t: t }); }
      if (!name) return out;
      var t = recType(key, d);
      if (key === "att.worktypes"){
        if ((d.list || "worktype") !== "worktype") return out;
        if (!d.end && !d.prior && !d.ended) C("종료일 없음");
        if (t){ var r = shortReason(d), act = isActive(d);
          if (r === "기타" && act) C("단축 사유 미입력");
          if (r === "육아기"){ var c = shortChildOf(d);
            if (!c){ if (act) C("자녀 정보 없음"); }
            else { var dl = childDeadline(c.ref, LEAVE_LIMITS.shortChild.age, LEAVE_LIMITS.shortChild.grade); if (d.start && d.start > dl) V("자녀 연령 기한(" + dl + ") 이후 시작"); } }
          if (r === "임신기"){ var due = d.due_date; if (!due){ var k2 = null; childrenOf(name).forEach(function(k){ var dd = k.due || k.real; if (!k2 && dd && dd >= (d.start || "") && dT(dd) - dT(d.start) <= 300 * 864e5) k2 = k; }); if (k2) due = k2.due || k2.real; }
            if (!due){ if (act) C("출산 예정일 없음"); }
            else if (!/고위험/.test([d.tags, d.content].join(" "))){ var lmp = addDay(due, -280), w12 = addDay(lmp, 84), w32 = addDay(lmp, 218), e = d.end || d.start;
              if (d.start && !(e <= w12 || d.start >= w32)) V("임신 12주~32주 사이 사용(" + w12 + "~" + w32 + ")"); } }
          if (r === "가족돌봄" && !d.family && act) C("돌봄 대상 가족 없음");
        }
      } else {
        var k = limitKind(d.type || "");
        if (k === "spouse"){ var s = spouseInfo(d); if (s){ if (s.over) V("법정 일수 초과(" + fmtN(s.used) + "/" + s.limit + "일)"); if (s.late) V("사용 기한(" + s.due + ") 뒤 사용"); if (s.n - 1 > s.split) V("분할 " + (s.n - 1) + "회(최대 " + s.split + "회)"); if (!s.birth) C("출산일 없음(첫 사용일로 추정)"); } }
        if (k === "maternity"){ var mt = maternityInfo(d); if (mt){ if (mt.over) V("법정 일수 초과(" + mt.used + "/" + mt.limit + "일)"); if (mt.postShort) V("출산 후 " + mt.post + "일(" + mt.needPost + "일 이상 필요)"); if (mt.child.est && d.end && d.end < todayStr()) C("실제 출산일 없음"); } }
        if (k === "parental"){ var p = parentalInfo(d).cur; if (p){
          if (p.over) V("1년 6개월 초과(" + fmtM(p.used) + ")"); else if (p.overBase) V("1년 초과(6개월 연장 대상 표시 없음, " + fmtM(p.used) + ")");
          if (p.late) V("자녀 기한(" + p.deadline + ") 뒤 사용"); if (p.splitOver) V("분할 " + p.splitUsed + "회(최대 " + LEAVE_LIMITS.parental.splits + "회)");
          p.shorts.filter(function(z){ return sameRec(z.rec.data, d); }).forEach(function(z){ z.issues.forEach(function(i){ V("단기 육아휴직: " + i); }); });
          if (p.unknown) C("자녀 미지정"); } }
        if (k === "family"){ var f = familyInfo(d), y = String(d.start || "").slice(0, 4), o = f.years.filter(function(z){ return z.y === y; })[0]; if (o){ if (o.total > LEAVE_LIMITS.family.total) V(y + "년 가족돌봄 " + fmtN(o.total) + "일(연 90일 초과)"); if (o.lv > LEAVE_LIMITS.family.leave) V(y + "년 가족돌봄휴가 " + fmtN(o.lv) + "일(연 10일 초과)"); } }
        if (k === "infert"){ var i = infertInfo(d), yy = String(d.start || "").slice(0, 4), io = i.years.filter(function(z){ return z.y === yy; })[0]; if (io && io.used > io.limit) V(yy + "년 난임치료휴가 " + fmtN(io.used) + "일(연 " + io.limit + "일 초과)"); }
        if (k === "period"){ var pr = periodInfo(d); if (pr.over) V("누적 " + fmtM(pr.used) + "(1년 이상)"); }
        if (isActive(d) || (d.start || "") >= "2026-11-01"){ var dk = key === "leave.status" ? "leave" : "absence", miss = missingRequired(REC_DEF[dk], dk, d); if (miss.length) C("필수 항목 누락: " + miss.join(", ")); }
        if (key === "absence.status" && !abEnd(d) && !d.prior) C("종료일·복직일 없음");
      }
      // 같은 사람 · 같은 구분 기록의 중복 · 기간 겹침
      if (t && d.start){
        var same = pRecs(key, name, [t]).filter(function(y){ return y.id !== x.id; }), e1 = key === "absence.status" ? abEndOrToday(d) : (d.end || d.start);
        if (same.some(function(y){ return y.data.start === d.start && (y.data.end || "") === (d.end || ""); })) C("같은 기간 기록이 2건 이상(중복 입력)");
        else if (same.some(function(y){ var e = y.data, e2 = key === "absence.status" ? abEndOrToday(e) : (e.end || e.start); return e.start && e.start <= e1 && d.start <= e2; })) V("같은 구분 기록과 기간이 겹침");
      }
      // 동명이인 의심: 기간이 겹치는 다른 기록의 사업부가 다름
      if (d.start && d.org && !d.prior){ var e3 = d.end || d.start;
        var clash = personTimeline(name).pts.filter(function(p){ return p.id !== x.id && p.sa && p.sa !== d.org; }).some(function(p){
          var rec = null; LINK_SRC.some(function(s){ rec = (S.recs[s[0]] || []).filter(function(z){ return z.id === p.id; })[0]; return !!rec; });
          var e = rec ? rec.data : null; return e && e.start <= e3 && d.start <= (e.end || e.start); });
        if (clash) C("같은 기간에 다른 사업부 기록이 있음(동명이인 여부 확인)"); }
      // 이상자 관리는 법 기준과 다르게 사용된 기록(위반)만 다룬다. 빈 칸·중복 입력 같은 자료 정리 항목은 제외
      return out.filter(function(i){ return i.lv === "위반" && !/겹침/.test(i.t); });
    });
  }
  function issueBadges(list){ return list.map(function(i){ return '<span class="badge ' + (i.lv === "위반" ? "danger" : "warn") + '" style="margin:1px 2px 1px 0">' + esc(i.t) + '</span>'; }).join(""); }
  var ISS_CATS = ["기간·일수 초과", "사용 기한 경과", "분할 횟수 초과", "사용 기준 위반"];
  function issueCat(t){ return /분할/.test(t) ? ISS_CATS[2] : /기한|이후 시작/.test(t) ? ISS_CATS[1] : /초과|1년 이상/.test(t) ? ISS_CATS[0] : ISS_CATS[3]; }
  function issueCount(key, recs){ var n = 0, by = {}; recs.forEach(function(x){ var l = recIssues(key, x); if (l.length){ n++; var seen = {}; l.forEach(function(i){ var k = issueCat(i.t); if (!seen[k]){ seen[k] = 1; by[k] = (by[k] || 0) + 1; } }); } }); return { n: n, by: by }; }
  function issueBtn(cnt, on){ return '<button class="ms ms-btn iss' + (on ? " on" : "") + '" data-fiss="1" title="법정 기간·일수 초과, 사용 기한 경과 등 법 기준과 다르게 사용된 기록만 보기">⚠ 이상자 관리<b>' + cnt.n + '</b><small class="hint" style="display:block;font-size:10.5px;font-weight:500">법 기준과 다르게 사용</small></button>'; }
  function issueLvSel(f, cnt){ return '<select id="fIssLv" title="이상 사유"><option value="">전체 사유' + (cnt ? " (" + cnt.n + ")" : "") + '</option>' + ISS_CATS.filter(function(k){ return !cnt || cnt.by[k] || f.issLv === k; }).map(function(k){ return '<option value="' + k + '"' + (f.issLv === k ? " selected" : "") + '>' + k + (cnt ? " (" + (cnt.by[k] || 0) + ")" : "") + '</option>'; }).join("") + '</select>'; }
  function issueMatch(key, x, f){ if (!f.iss) return true; var l = recIssues(key, x); if (!l.length) return false; return !f.issLv || l.some(function(i){ return issueCat(i.t) === f.issLv; }); }

  function genDetail(c, defKey, x, after){
    var def = REC_DEF[defKey], g = def.gen, d = x.data, key = c.id + "." + def.menu;
    var canEd = can(key, "edit") || (can(key, "write") && String(x.created_by || "").toLowerCase() === me.email);
    var long = def.fields.filter(function(z){ return z[2] === "textarea"; }), short = def.fields.filter(function(z){ return z[2] !== "textarea" && z[2] !== "caselinks" && z[0] !== g.typeF && z[0] !== g.nameF; });
    var clk = defKey === "cases" ? caseLinksOf(x) : null;
    var st = genStatus(def, d);
    var hist = g.history ? genRows(c, def).filter(function(y){ return y.id !== x.id && String(y.data[g.nameF] || "").trim() === String(d[g.nameF] || "").trim(); }).concat([x]).sort(function(a, b){ return String(a.data.start || "").localeCompare(String(b.data.start || "")); }) : [];
    var files = d.files || [];
    var linkOn = (c.id === "leave" || c.id === "absence") && def.menu === "status";
    var lkHtml = linkOn ? linkedHtml(nm(d), d.type || "", x.id) : "", limHtml = linkOn ? limitCard(d) : "";
    var kidHtml = linkOn && (linkGroupOf(d.type || "") || [])[0] === "모성·육아" ? childCards(nm(d), d, c.id + ".status") : "";
    var m = showModal('<div style="display:flex;justify-content:space-between;gap:10px"><div>' + (g.typeF && d[g.typeF] ? genCell(def, g.typeF, d) + " " : "") + (st ? '<span class="badge ' + stCls(st) + '">' + esc(st) + '</span>' + rtTag(d) : '') +
      '<h3 style="font-size:18px;margin-top:6px">' + esc(d[g.nameF] || "") + '</h3><div class="hint" style="font-size:12.5px">' + esc([d.org, d.team].filter(Boolean).join(" · ")) + '</div></div><button class="btn sm ghost" id="dx">닫기 ✕</button></div>' +
      '<div class="kv two" style="margin-top:12px">' + short.filter(function(z){ return z[0] !== "org" && z[0] !== "team"; }).map(function(z){ var v = d[z[0]]; return '<div class="row"><span class="hint">' + z[1] + '</span><span>' + (v == null || v === "" ? '<span class="hint">-</span>' : (z[0] === "url" ? '<a href="' + esc(v) + '" target="_blank" rel="noopener">원문 열기 ↗</a>' : esc(v) + (z[0] === "days" ? "일" : ""))) + '</span></div>'; }).join("") + '</div>' +
      long.map(function(z){ return d[z[0]] ? '<h4 style="margin:14px 0 6px;font-size:13px">' + z[1] + '</h4><div class="wraptext" style="font-size:13.5px;line-height:1.65;background:var(--paper-0);border-radius:10px;padding:12px 14px">' + esc(d[z[0]]) + '</div>' : ''; }).join("") +
      (g.files ? '<h4 style="margin:14px 0 6px;font-size:13px">첨부 파일 (' + files.length + ')</h4><div class="file-list" id="gdFiles">' + (files.length ? files.map(function(fl, i){ return '<div class="fl"><button class="lk" data-open="' + i + '">📄 ' + esc(fl.name) + '</button><span class="hint">' + (fl.size ? Math.round(fl.size / 1024) + "KB · " : "") + esc(fl.at || "") + '</span>' + (canEd ? '<button class="btn sm ghost" data-rm="' + i + '">삭제</button>' : '') + '</div>'; }).join("") : '<span class="hint" style="font-size:12.5px">첨부된 파일이 없습니다.</span>') + '</div>' +
        (canEd ? '<label class="btn sm" style="margin-top:8px;display:inline-block;cursor:pointer">+ 파일 첨부<input type="file" id="gdUp" multiple hidden></label>' : '') : '') +
      (clk && (clk.mine.length || clk.back.length) ? '<h4 style="margin:14px 0 6px;font-size:13px">연계 사건</h4><div class="cl-view">' + clk.mine.map(function(y){ return '<button type="button" class="cl-item" data-clk="' + y.id + '"><b>' + esc(y.data.target) + '</b> <small>' + esc([y.data.start, y.data.type, y.data.org, y.data.status].filter(Boolean).join(" · ")) + '</small></button>'; }).join("") + clk.back.map(function(y){ return '<button type="button" class="cl-item back" data-clk="' + y.id + '"><b>' + esc(y.data.target) + '</b> <small>' + esc([y.data.start, y.data.type, y.data.org, y.data.status].filter(Boolean).join(" · ")) + ' · 이 사건을 연계함</small></button>'; }).join("") + '</div>' : '') +
      (linkOn ? orgHistHtml(nm(d)) : "") + limHtml + kidHtml + lkHtml +
      (!lkHtml && hist.length > 1 ? '<h4 style="margin:16px 0 6px;font-size:13px">' + esc(d[g.nameF]) + ' 님의 ' + esc(def.noun) + ' 이력 (총 ' + hist.length + '건)</h4><div class="tbl-box" style="max-height:220px"><table class="rec compact" style="min-width:0"><thead><tr><th>구분</th><th>기간</th><th>일수</th><th>상태</th></tr></thead><tbody>' +
        hist.map(function(y){ return '<tr class="' + (y.id === x.id ? "cur" : "") + '"><td>' + esc(y.data[g.typeF] || "") + '</td><td>' + genCell(def, "_period", y.data) + '</td><td>' + (y.data.days ? esc(y.data.days) + "일" : "") + '</td><td>' + genCell(def, "_status", y.data) + '</td></tr>'; }).join("") + '</tbody></table></div>' : '') +
      '<div class="modal-actions" style="margin-top:14px"><span class="hint" style="font-size:11.5px;margin-right:auto">' + esc(x.updated_by || x.created_by || "") + ' · ' + esc(String(x.updated_at || x.created_at || "").slice(0, 10)) + '</span>' + (defKey === "discipline" && d.case_id && (S.recs["case.cases"] || []).some(function(y){ return y.id === d.case_id; }) ? '<button class="btn" id="dCase">관련 사건 보기</button>' : '') + (canEd ? '<button class="btn primary" id="dEd">수정</button>' : '') + '</div>', lkHtml || limHtml || kidHtml || hist.length > 1 || long.length > 1 || g.files ? "wide" : "mid");
    $("#dx", m).onclick = closeModal;
    if (linkOn){ wireLinked(m, x.id, after); ensureLinked(m, function(){ genDetail(c, defKey, x, after); }); }
    function reopenG(){ after(); if ((S.recs[key] || []).indexOf(x) >= 0) genDetail(c, defKey, x, after); }
    if ($("#dEd", m)) $("#dEd", m).onclick = function(){ openRecord(c, defKey, x, reopenG); };
    $all("[data-clk]", m).forEach(function(b){ b.onclick = function(){ var y = (S.recs["case.cases"] || []).filter(function(z){ return z.id === b.dataset.clk; })[0]; if (y) genDetail(c, "cases", y, function(){ genDetail(c, defKey, x, after); }); }; });
    if ($("#dCase", m)) $("#dCase", m).onclick = function(){ var cx = S.recs["case.cases"].filter(function(y){ return y.id === d.case_id; })[0]; genDetail(c, "cases", cx, function(){ genDetail(c, defKey, x, after); }); };
    if (linkOn) wirePriorBtns(m, d, reopenG);
    $all("[data-open]", m).forEach(function(b){ b.onclick = function(){ openFile(files[+b.dataset.open].path); }; });
    $all("[data-rm]", m).forEach(function(b){ b.onclick = async function(){
      var fl = files[+b.dataset.rm]; if (!confirm("'" + fl.name + "' 파일을 삭제할까요?")) return;
      var data = Object.assign({}, x.data, { files: files.filter(function(z){ return z !== fl; }) });
      var r = await sb.from("portal_records").update({ data: data, updated_by: me.email, updated_at: new Date().toISOString() }).eq("id", x.id).select("*");
      if (r.error || !r.data || !r.data.length){ alert("삭제하지 못했습니다: " + errMsg(r)); return; }
      sb.storage.from(BUCKET).remove([fl.path]).then(function(){}); Object.assign(x, r.data[0]); genDetail(c, defKey, x, after);
    }; });
    if ($("#gdUp", m)) $("#gdUp", m).onchange = async function(e){
      var fs = Array.prototype.slice.call(e.target.files || []); if (!fs.length) return;
      try { for (var i = 0; i < fs.length; i++){ if (fs[i].size > 30 * 1024 * 1024){ alert(fs[i].name + ": 30MB를 넘는 파일은 올릴 수 없습니다."); continue; } await uploadRecFile(c, def, x, fs[i]); } toast("첨부했습니다."); }
      catch(err){ alert("첨부하지 못했습니다: " + err.message); }
      genDetail(c, defKey, x, after);
    };
  }
  /* ---------- 공통 통계 ---------- */
  var gsPeriod = {};
  function drawGenStats(c, defKey, host){
    var def = REC_DEF[defKey], g = def.gen, st = g.stats, dateF = st.date || "start", today = todayStr(), Y = new Date().getFullYear(), md2 = today.slice(5);
    var per = gsPeriod[defKey] || "all", from = wsFrom(per), plabel = WS_PERIODS.filter(function(p){ return p[0] === per; })[0][1];
    var allR = genRows(c, def).filter(function(x){ return !x.data.prior; }), rows = allR.filter(function(x){ return !from || (x.data[dateF] && x.data[dateF] >= from); });
    function ytd(y){ return allR.filter(function(x){ var s = String(x.data[dateF] || ""); return s.slice(0, 4) === String(y) && s.slice(5) <= md2; }).length; }
    var cur = ytd(Y), prev = ytd(Y - 1);
    var kp = [[plabel + " " + def.noun, rows.length + "<small>건</small>", "전체 " + allR.length + "건"], ["올해", cur + "<small>건</small>", deltaTxt(cur, prev)]];
    if (g.status === "period"){ var on = allR.filter(function(x){ return pStatus(x.data) === "진행 중"; }), pl = allR.filter(function(x){ return pStatus(x.data) === "예정"; }); kp.push(["현재 진행 중", on.length + "<small>건</small>", "예정 " + pl.length + "건"]); }
    else if (g.status){ var open = allR.filter(function(x){ return !/종결|완료|종료/.test(genStatus(def, x.data)); }); kp.push(["진행 중", open.length + "<small>건</small>", open.length ? "종결되지 않은 건" : "모두 종결"]); }
    var durs = st.duration ? rows.map(function(x){ var a = parseD(x.data[st.duration[0]]), b = parseD(x.data[st.duration[1]]); return a && b && b >= a ? Math.round((b - a) / 864e5) + 1 : null; }).filter(function(v){ return v != null; }) : [];
    if (st.duration) kp.push([st.duration[2] || "평균 기간", (durs.length ? avg(durs) : "-") + "<small>일</small>", durs.length ? "중앙값 " + median(durs) + "일 · 최장 " + Math.max.apply(null, durs) + "일" : "계산할 자료 없음"]);
    var dims = st.dims.map(function(dm){ var m = tally(rows, function(x){ var v = x.data[dm[1]]; return dm[2] === "multi" ? String(v || "").split(",").map(function(s){ return s.trim(); }).filter(Boolean) : (v || "(미기재)"); }); return { title: dm[0], key: dm[1], list: pairs(m) }; });
    var years = []; allR.forEach(function(x){ var y = String(x.data[dateF] || "").slice(0, 4); if (/^\d{4}$/.test(y) && years.indexOf(y) < 0) years.push(y); }); years.sort();
    var typeK = g.typeF, tnames = pairs(tally(allR, function(x){ return x.data[typeK] || "(미기재)"; })).slice(0, 4).map(function(p){ return p[0]; });
    var yItems = years.map(function(y){ var l = allR.filter(function(x){ return String(x.data[dateF] || "").slice(0, 4) === y; }); return { k: y, label: y + "년", short: y.slice(2) + "년", parts: tnames.map(function(t){ return l.filter(function(x){ return (x.data[typeK] || "(미기재)") === t; }).length; }).concat([l.filter(function(x){ return tnames.indexOf(x.data[typeK] || "(미기재)") < 0; }).length]) }; });
    var months = []; for (var i = 11; i >= 0; i--){ var dd = new Date(Y, new Date().getMonth() - i, 1), k = ymd(dd).slice(0, 7); months.push({ k: k, label: k, short: (dd.getMonth() === 0 || i === 11 ? String(dd.getFullYear()).slice(2) + "." : "") + (dd.getMonth() + 1) + "월", v: allR.filter(function(x){ return String(x.data[dateF] || "").slice(0, 7) === k; }).length }); }
    var ins = [];
    dims.slice(0, 3).forEach(function(dm){ if (dm.list.length && rows.length) ins.push(dm.title.replace(/별$/, "") + "은(는) <b>" + esc(dm.list[0][0]) + "</b>이(가) " + dm.list[0][1] + "건(" + pc(dm.list[0][1], rows.length) + "%)으로 가장 많습니다."); });
    ins.push("올해(1월 1일~" + (+md2.slice(0, 2)) + "월 " + (+md2.slice(3)) + "일) " + cur + "건, " + deltaTxt(cur, prev) + "입니다.");
    if (durs.length) ins.push((st.duration[2] || "평균 기간") + "은 " + avg(durs) + "일(중앙값 " + median(durs) + "일)입니다.");
    var extra = st.extra ? st.extra(rows, allR, c) : null;
    if (extra && extra.ins) ins = ins.concat(extra.ins);
    var h = genNav(c, def.menu, def, "stats") +
      '<div class="rec-tools">' + WS_PERIODS.map(function(p){ return '<button class="btn sm' + (p[0] === per ? " primary" : "") + '" data-gp="' + p[0] + '">' + p[1] + '</button>'; }).join("") + '<span class="grow"></span><span class="hint" style="font-size:12px">' + esc(fLabel(def, dateF)) + ' 기준</span><button class="btn sm" id="gsPdf">⬇ PDF 다운로드</button><button class="btn sm" id="gsXls">⬇ 엑셀 다운로드</button></div>' +
      '<div id="wsDash"><div class="rpt-h"><div><b>' + esc(def.title) + ' 통계</b><span>HRM팀 노무관리파트 · ' + esc(c.name) + '</span></div><div class="rpt-m">기간: ' + esc(plabel) + (from ? " (" + from + " ~ " + today + ")" : "") + '<br>기준일 ' + today + ' · 작성 ' + esc(me.name) + '</div></div>' +
      '<div class="kpis' + (kp.length > 4 ? " k6" : "") + '" style="' + (kp.length === 3 ? "grid-template-columns:repeat(3,minmax(0,1fr))" : "") + '">' + kp.map(function(k){ return '<div class="kpi"><div class="k">' + esc(k[0]) + '</div><div class="v">' + k[1] + '</div><div class="s">' + k[2] + '</div></div>'; }).join("") + '</div>' +
      '<div class="insight"><div class="ih">💡 한눈에 보기</div><ul>' + ins.map(function(s){ return '<li>' + s + '</li>'; }).join("") + '</ul></div>' +
      '<div class="an-grid">' + wsPanel("연도별 추이", (years[0] || "-") + " ~ " + (years[years.length - 1] || "-") + " · " + esc(fLabel(def, typeK)) + "별", '<div class="legend" style="margin-bottom:4px">' + tnames.map(function(t, i){ return '<span class="lg s' + (i + 1) + '"></span>' + esc(t); }).join("") + '</div>' + wsCols(yItems, { names: tnames.concat(["기타"]) })) +
      wsPanel("최근 12개월 월별 건수", esc(fLabel(def, dateF)) + " 기준", wsCols(months, {})) + '</div>' +
      '<h3 class="ws-h">구분별 분석 <span>' + esc(plabel) + ' · ' + rows.length + '건</span></h3><div class="ws-grid">' + dims.map(function(dm){ return wsPanel(dm.title, "", wsBars(dm.list.slice(0, 12), rows.length)); }).join("") + (extra && extra.panels ? extra.panels : "") + '</div></div>';
    host.innerHTML = h;
    $all("[data-gp]", host).forEach(function(b){ b.onclick = function(){ gsPeriod[defKey] = b.dataset.gp; drawGenStats(c, defKey, host); }; });
    var fname = def.title.replace(/[\s·\/]/g, "") + "_통계_" + plabel.replace(/\s/g, "") + "_" + today;
    $("#gsPdf").onclick = function(){ exportPdf(this, $("#wsDash"), fname + ".pdf", c.id, "pdf " + def.title); };
    $("#gsXls").onclick = function(){
      if (!window.XLSX){ alert("엑셀 도구를 불러오지 못했습니다. 새로고침 후 다시 시도하세요."); return; }
      var wb = XLSX.utils.book_new();
      function sh(name, aoa){ XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), name.slice(0, 28)); }
      sh("요약", [[def.title + " 통계"], [], ["기간", plabel], ["기준일", today], [], ["항목", "값", "비고"]].concat(kp.map(function(k){ return [k[0], k[1].replace(/<[^>]+>/g, " ").trim(), k[2].replace(/<[^>]+>/g, "")]; })).concat([[], ["한눈에 보기"]]).concat(ins.map(function(s){ return [s.replace(/<[^>]+>/g, "")]; })));
      dims.forEach(function(dm){ sh(dm.title, [[dm.title, "건수", "비율(%)"]].concat(dm.list.map(function(p){ return [p[0], p[1], pc(p[1], rows.length)]; }))); });
      sh("연도별", [["연도"].concat(tnames).concat(["기타", "합계"])].concat(yItems.map(function(x){ return [x.k].concat(x.parts).concat([x.parts.reduce(function(s, v){ return s + v; }, 0)]); })));
      sh("월별", [["월", "건수"]].concat(months.map(function(x){ return [x.k, x.v]; })));
      sh("목록", [def.fields.map(function(z){ return z[1]; })].concat(rows.map(function(x){ return def.fields.map(function(z){ var v = x.data[z[0]]; return v == null ? "" : v; }); })));
      XLSX.writeFile(wb, fname + ".xlsx"); logp(c.id, "export", "xlsx " + def.title);
    };
  }
  /* ---------- 카테고리별 현황표 정의 ---------- */
  var GENDER = ["", "여", "남"];
  REC_DEF.leave = { menu: "status", title: "휴가 현황", noun: "휴가",
    fields: [["type", "구분", "select", ["출산전후휴가", "배우자 출산휴가", "유산·사산휴가", "배우자 유산·사산휴가", "난임치료휴가", "태아검진휴가", "수유시간", "보건휴가", "가족돌봄휴가", "병가", "무급휴가", "공가", "경조휴가", "리프레쉬휴가", "기타"]],
      ["target", "이름", "text"], ["gender", "성별", "select", GENDER], ["org", "소속", "text"], ["team", "팀", "text"], ["start", "시작일", "date"], ["end", "종료일", "date"], ["days", "일수", "number"],
      ["due_date", "출산 예정일", "date"], ["birth", "실제 출산일(자녀 생년월일)", "date"], ["multi", "다태아", "select", ["쌍둥이", "세쌍둥이 이상"]], ["preterm", "미숙아", "select", ["미숙아"]], ["child_name", "자녀 호칭(선택)", "text", "태명·이름"], ["family", "돌봄 대상 가족", "text"], ["return_date", "복직일", "date"],
      ["basis", "문서번호", "text"], ["return_doc", "복직원 문서번호", "text"], ["email", "개인 메일", "text"], ["tags", "태그", "text"], ["content", "세부 내용", "textarea"]],
    gen: { typeF: "type", nameF: "target", status: "period", history: true, files: true, cols: ["type", "target", "org", "team", "_period", "days", "_limit", "basis", "_status"],
      statsFirst: true, groups: [["모성·육아", ["출산전후휴가", "배우자 출산휴가", "유산·사산휴가", "배우자 유산·사산휴가", "난임치료휴가", "태아검진휴가", "수유시간"]], ["가족돌봄", ["가족돌봄휴가"]], ["병가", ["병가"]], ["보건·무급·공가·기타", ["보건휴가", "무급휴가", "공가", "경조휴가", "리프레쉬휴가", "기타"]]],
      hint: "연차 외 휴가 사용 기록입니다(출산전후·배우자 출산·유산사산·난임치료·태아검진·가족돌봄·병가·보건·무급·공가 등). 이름을 누르면 휴직·단축근무까지 이어진 연계 이력과 법정 한도 대비 잔여가 함께 보입니다. 시작·종료일은 홈의 근무형태 변경 알림에 표시됩니다(하루짜리 수시 휴가는 제외).",
      stats: { date: "start", dims: [["휴가 유형별", "type"], ["사업부별", "org"], ["성별", "gender"], ["팀별", "team"]], duration: ["start", "end", "평균 사용 기간"] } } };
  REC_DEF.absence = { menu: "status", title: "휴직·복직 현황", noun: "휴직",
    fields: [["type", "구분", "select", ["육아휴직", "단기 육아휴직", "임신 중 육아휴직", "배우자 임신 중 육아휴직", "가족돌봄휴직", "질병휴직", "무급휴직", "기타휴직"]],
      ["target", "이름", "text"], ["gender", "성별", "select", GENDER], ["org", "소속", "text"], ["team", "팀", "text"], ["start", "휴직 시작일", "date"], ["end", "휴직 종료일", "date"], ["days", "일수", "number"],
      ["return_date", "복직일", "date"], ["prior", "입사 전 사용(타사)", "select", ["입사 전(타사)"]], ["birth", "자녀 생년월일(실제 출산일)", "date"], ["due_date", "출산 예정일", "date"], ["multi", "다태아", "select", ["쌍둥이", "세쌍둥이 이상"]], ["child_name", "자녀 호칭(선택)", "text", "태명·이름"], ["ext6", "육아휴직 6개월 연장", "select", ["대상"]], ["short_why", "단기 육아휴직 사유", "select", ["휴원·휴교·방학", "자녀 질병·사고 입원", "감염병 등 격리", "기타"]], ["family", "돌봄 대상 가족", "text"],
      ["basis", "휴직원 문서번호", "text"], ["return_doc", "복직원 문서번호", "text"], ["email", "개인 메일", "text"],
      ["tags", "태그", "text"], ["content", "세부 내용", "textarea"]],
    gen: { typeF: "type", nameF: "target", status: "period", history: true, files: true, cols: ["type", "target", "gender", "org", "team", "_period", "days", "_limit", "return_date", "_status"], periodLabel: "휴직 기간",
      statsFirst: true, groups: [["육아휴직", ["육아휴직", "단기 육아휴직", "임신 중 육아휴직", "배우자 임신 중 육아휴직"]], ["가족돌봄", ["가족돌봄휴직"]], ["질병", ["질병휴직"]], ["무급·기타", ["무급휴직", "기타휴직"]]],
      hint: "육아휴직(단기·배우자 임신 중 포함)·가족돌봄휴직·질병휴직(병가 1개월 이상)·무급휴직 기록입니다. 질병·무급·기타휴직은 재직 중 종류별 누적 1년 미만입니다. 육아휴직 기간은 달력 기준 개월로 셉니다. 이름을 누르면 휴가·단축근무까지 이어진 연계 이력과 한도·사용 기한이 함께 보입니다. 휴직 시작일과 복직일(종료 다음 날)은 홈의 근무형태 변경 알림에 표시됩니다.",
      stats: { date: "start", dims: [["휴직 유형별", "type"], ["사업부별", "org"], ["성별", "gender"], ["팀별", "team"]], duration: ["start", "end", "평균 휴직 기간"],
        extra: function(rows, all){
          var t = todayStr(), in90 = ymd(new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate() + 90));
          var back = all.filter(function(x){ var d = x.data; return !d.ended && d.end && d.end >= t && d.end <= in90; }).sort(function(a, b){ return a.data.end.localeCompare(b.data.end); });
          var cc = rows.filter(function(x){ return x.data.type === "육아휴직" && x.data.gender; }), men = cc.filter(function(x){ return x.data.gender === "남"; }).length;
          return { ins: (cc.length ? ["육아휴직 사용 " + cc.length + "건 중 남성은 <b>" + men + "건(" + pc(men, cc.length) + "%)</b>입니다."] : []).concat(["앞으로 90일 안에 복직 예정은 <b>" + back.length + "명</b>입니다."]),
            panels: wsPanel("복직 예정 (90일 이내)", t + " ~ " + in90, back.length ? '<table class="tbl mini"><thead><tr><th>종료일</th><th>이름</th><th>소속</th><th>구분</th></tr></thead><tbody>' + back.map(function(x){ var d = x.data; return '<tr><td>' + esc(d.end) + '</td><td><b>' + esc(d.target) + '</b></td><td>' + esc([d.org, d.team].filter(Boolean).join(" ")) + '</td><td>' + esc(d.type) + '</td></tr>'; }).join("") + '</tbody></table>' : '<p class="hint">예정된 복직이 없습니다.</p>', " wide") };
        } } } };
  // 사건 유형별 진행 상태 · 처리 결과 선택지
  var CASE_FLOW = {
    "직장 내 괴롭힘": { status: ["접수", "조사 중", "인사위원회", "노동청 결과 대기", "종결"], result: ["해당(인정)", "미해당(혐의 없음)", "자진 취하", "당사자 합의", "징계", "진행 중"] },
    "직장 내 성희롱": { status: ["접수", "조사 중", "인사위원회", "노동청 결과 대기", "종결"], result: ["해당(인정)", "미해당(혐의 없음)", "자진 취하", "당사자 합의", "징계", "진행 중"] },
    "비위행위": { status: ["접수", "조사 중", "인사위원회", "재심", "종결"], result: ["미해당(혐의 없음)", "징계", "권고사직", "불문처리"] },
    "노동위원회": { status: ["접수", "답변서 진행", "심문회의", "판정서 대기", "재심 신청", "재심 판정서 대기", "후속조치", "종결"], result: ["기각", "각하", "화해", "인정"] },
    "산재": { status: ["접수", "보험가입자 의견서", "결과 대기", "재심신청", "종결"], result: ["해당(인정)", "미해당(불인정)"] } };
  // 목록 정렬·필터용 전체 순서(예전 값 「노동청 진행」 「노동위원회 진행」 「자진취하」 포함)
  var CASE_STATUS_ALL = ["접수", "조사 중", "답변서 진행", "보험가입자 의견서", "인사위원회", "심문회의", "판정서 대기", "결과 대기", "노동청 결과 대기", "노동청 진행", "노동위원회 진행", "재심", "재심 신청", "재심신청", "재심 판정서 대기", "후속조치", "종결"];
  var CASE_RESULT_ALL = ["해당(인정)", "인정", "미해당(혐의 없음)", "미해당(불인정)", "기각", "각하", "자진 취하", "자진취하", "당사자 합의", "화해", "징계", "권고사직", "불문처리", "진행 중"];
  REC_DEF.cases = { menu: "cases", title: "사건 현황", noun: "사건",
    fields: [["type", "유형", "select", ["직장 내 괴롭힘", "직장 내 성희롱", "비위행위", "노동위원회", "산재"]], ["target", "사건명", "text"], ["start", "접수일", "date"], ["end", "종결일", "date"],
      ["company", "회사", "text"], ["org", "사업부", "text"], ["reporter", "신고인", "text"], ["victim", "피해 근로자", "text"], ["accused", "행위자(피신고인)", "text"], ["investigator", "조사자", "text"],
      ["status", "진행 상태", "select", CASE_STATUS_ALL], ["result", "처리 결과", "select", CASE_RESULT_ALL],
      ["action", "조치 내용", "text"], ["folder", "자료 폴더", "text"], ["linked", "연계 사건", "caselinks"], ["summary", "사건 개요·주장 행위", "textarea"], ["note", "비고", "textarea"]],
    gen: { typeF: "type", nameF: "target", status: "status", sort: "start", files: true, yearSel: true, typeSel: true, sortOpts: ["org", "result", "_status", "type"], periodSel: true, cols: ["type", "target", "start", "org", "accused", "result", "action", "_linked", "_files", "_status"],
      hint: "직장 내 괴롭힘·성희롱 신고, 비위행위 조사, 노동위원회 사건의 접수·처리 현황입니다. 민감 정보이므로 권한이 있는 사람만 볼 수 있습니다.",
      stats: { date: "start", dims: [["사건 유형별", "type"], ["처리 결과별", "result"], ["사업부별", "org"], ["진행 상태별", "status"], ["회사별", "company"]], duration: ["start", "end", "평균 처리 기간"],
        extra: function(rows){
          var disc = (S.recs["case.discipline"] || []), byT = pairs(tally(disc, function(x){ return x.data.type || "(미기재)"; }));
          var hr = rows.filter(function(x){ return /괴롭힘|성희롱/.test(x.data.type || ""); }), yes = hr.filter(function(x){ return /해당\(인정\)|징계/.test(x.data.result || ""); }).length;
          return { ins: (hr.length ? ["괴롭힘·성희롱 신고 " + hr.length + "건 중 <b>인정 " + yes + "건(" + pc(yes, hr.length) + "%)</b>입니다."] : []).concat(disc.length ? ["징계 이력은 총 " + disc.length + "건이며 " + esc(byT[0][0]) + "이(가) " + byT[0][1] + "건으로 가장 많습니다."] : []),
            panels: wsPanel("징계 종류 분포", "징계 이력 " + disc.length + "건", wsBars(byT, disc.length)) };
        } } } };
  REC_DEF.discipline = { menu: "discipline", title: "징계 이력", noun: "징계",
    fields: [["type", "징계 종류", "select", ["경고", "견책", "감봉", "정직", "강등", "해고", "권고사직", "포상"]], ["target", "성명", "text"], ["company", "회사", "text"], ["org", "사업부", "text"], ["team", "팀", "text"], ["rank", "직위", "text"],
      ["start", "징계 일자", "date"], ["detail", "징계 내용", "text", "예: 감봉 1개월"], ["reason", "사유", "text"], ["committee", "인사위원회", "text", "개최일 등"], ["case_ref", "관련 사건", "caseref"], ["period", "대상 기간", "text"], ["appeal", "재심 신청", "select", ["신청", "미신청"]], ["appeal_date", "재심 신청일", "date"], ["appeal_result", "재심 결과", "select", ["진행 중", "원처분 유지", "감경", "취소"]], ["note", "비고", "textarea"]],
    gen: { typeF: "type", nameF: "target", status: null, sort: "start", files: true, yearSel: true, typeSel: true, cols: ["type", "target", "org", "start", "detail", "reason", "case_ref", "appeal", "_files"], history: false,
      hint: "인사위원회 의결 등으로 확정된 징계·포상 이력입니다(상벌규정 서식 1 관리대장).",
      stats: { date: "start", dims: [["징계 종류별", "type"], ["사업부별", "org"], ["사유별", "reason"]] } } };
  REC_DEF.agenda = { menu: "agenda", title: "안건 정리", noun: "안건",
    fields: [["type", "유형", "multi", ["휴가", "근태", "복리후생", "임금", "근무환경", "건강검진", "기타"]], ["target", "안건(이슈)", "text"], ["round", "제안 시기", "text", "예: 26년 4분기"], ["start", "기준일", "date"], ["org", "제안 사업부", "text"],
      ["status", "상태", "select", ["백로그", "미해결", "검토 중", "의견 제시 완료", "추후 검토 예정", "현행 유지", "개선 완료"]], ["priority", "우선순위", "select", ["높음", "보통", "낮음"]],
      ["content", "제안 사항", "textarea"], ["result", "답변 내용", "textarea"], ["todo", "진행 필요 사항", "textarea"], ["note", "비고", "textarea"]],
    gen: { typeF: "type", nameF: "target", status: "status", sort: "start", files: true, cols: ["round", "type", "target", "org", "priority", "_files", "_status"],
      hint: "분기 노사협의회(기업문화발전위원회)에서 제안된 안건과 회사 답변입니다.", stats: { date: "start", dims: [["유형별", "type", "multi"], ["상태별", "status"], ["제안 사업부별", "org"], ["제안 시기별", "round"], ["우선순위별", "priority"]] } } };
  REC_DEF.safety = { menu: "status", title: "안전보건 관리 현황", noun: "관리 항목",
    fields: [["type", "구분", "select", ["산업안전보건위원회", "안전보건교육", "위험성평가", "합동·순회 점검", "건강검진·보건관리", "재해·사고", "법령 이행점검", "안전보건 계획·예산", "기타"]], ["target", "제목", "text"], ["start", "실시(예정)일", "date"], ["end", "종료일", "date"],
      ["org", "대상 사업장", "text"], ["owner", "담당", "text"], ["status", "진행 상태", "select", ["예정", "진행 중", "완료", "미실시"]], ["cycle", "주기", "select", ["수시", "매월", "분기", "반기", "연 1회"]], ["basis", "근거", "text"],
      ["content", "내용", "textarea"], ["result", "결과·조치 사항", "textarea"]],
    gen: { typeF: "type", nameF: "target", status: "status", sort: "start", files: true, cols: ["type", "target", "start", "org", "owner", "cycle", "_files", "_status"],
      hint: "산업안전보건위원회, 안전보건교육, 위험성평가, 점검, 재해 발생 등 안전보건 관리 활동의 일정과 결과입니다.", stats: { date: "start", dims: [["구분별", "type"], ["진행 상태별", "status"], ["사업장별", "org"], ["주기별", "cycle"]] } } };
  REC_DEF.opinions = { menu: "opinions", title: "노무 검토 의견", noun: "검토 의견",
    fields: [["type", "카테고리", "multi", ["임금", "채용", "근로관계종료", "괴롭힘", "성희롱", "4대보험", "근로자성", "퇴직금", "평균임금", "성과급", "무급휴직자", "무단결근", "기타소득", "임금채권상계", "법정의무교육", "근로시간", "휴가·휴직", "징계·해고", "취업규칙·제도", "산업안전", "기타"]],
      ["target", "문서 이름", "text"], ["start", "문의 접수일", "date"], ["end", "답변일", "date"], ["org", "요청 부서", "text"], ["asker", "요청자", "text"], ["advisor", "답변자·자문처", "text"], ["status", "상태", "select", ["요청", "검토 중", "완료"]],
      ["question", "질의 사항", "textarea"], ["content", "답변 내용", "textarea"], ["note", "결과·참고", "textarea"]],
    gen: { typeF: "type", nameF: "target", status: "status", sort: "start", files: true, cols: ["type", "target", "start", "end", "org", "advisor", "_files", "_status"],
      hint: "노무관리파트에서 답변한 노무 검토 의견과 외부 자문 이력입니다.", stats: { date: "start", dims: [["카테고리별", "type", "multi"], ["요청 부서별", "org"], ["답변자별", "advisor"], ["상태별", "status"]], duration: ["start", "end", "평균 답변 소요"] } } };
  var LAW_STAGES = ["입법예고", "시행예정", "시행"];
  REC_DEF.laws = { menu: "laws", title: "법령정보", noun: "법령 개정사항",
    fields: [["stage", "단계", "select", LAW_STAGES], ["target", "제목", "text"], ["law", "법령명", "text"], ["kind", "구분", "select", ["법률", "시행령", "시행규칙", "고시·지침", "판례·행정해석"]],
      ["announce", "공포·예고일", "date"], ["start", "시행일", "date"], ["due", "의견 제출 마감", "date"], ["month", "기준월", "text", "예: 2026-11"], ["url", "출처 링크", "text"], ["checked", "확인 상태", "select", ["원문 확인", "확인 필요"]],
      ["content", "주요 내용", "textarea"], ["impact", "실무 영향·할 일", "textarea"]],
    gen: { typeF: "stage", nameF: "target", status: "stage", sort: "month", files: false, cols: ["stage", "target", "law", "announce", "start", "due", "checked", "url"],
      hint: "인사·노무 관련 법령 개정사항입니다. 매월 초 입법예고 · 시행예정 · 시행으로 나누어 업데이트합니다. 내용은 반드시 출처 원문으로 다시 확인하세요." } };
  var LAW_CAT = { id: "home", name: "법령정보", ic: "⚖️", menus: [["laws", "법령정보"]] };
  // 기준월(업데이트) 최신순 → 같은 달 안에서는 기준일(오늘)과 가까운 날짜부터. 시행예정은 곧 시행되는 것, 시행·입법예고는 최근 것이 위로
  function lawDate(d){ return d.stage === "입법예고" ? (d.announce || d.due || "") : (d.start || d.announce || ""); }
  function lawCmp(a, b){ var A = a.data, B = b.data, m = String(B.month || "").localeCompare(String(A.month || "")); if (m) return m;
    var t = dT(todayStr()), da = lawDate(A), db = lawDate(B); if (!da || !db) return (da ? 0 : 1) - (db ? 0 : 1) || String(A.target || "").localeCompare(String(B.target || ""));
    return Math.abs(dT(da) - t) - Math.abs(dT(db) - t) || String(A.target || "").localeCompare(String(B.target || "")); }

  /* =====================================================================
     현황 종합: 휴가 · 휴직 · 근무형태 기록을 한 시트로 (필터 · 정렬 · 엑셀)
     ===================================================================== */
  var OV_SRC = [["휴가", "leave", "status", "leave.status"], ["휴직", "absence", "status", "absence.status"], ["근무형태", "att", "worktypes", "att.worktypes"]];
  var ovF = { src: { "휴가": true, "휴직": true, "근무형태": true }, type: "", org: "", team: "", st: "", gender: "", from: "", to: "", q: "", prior: false, sort: "start", dir: -1 };
  var OV_COLS = [["src", "분류"], ["type", "구분"], ["name", "이름"], ["gender", "성별"], ["org", "소속"], ["team", "팀"], ["start", "시작일"], ["end", "종료일"], ["days", "일수"], ["ret", "복직일"], ["st", "상태"], ["basis", "문서번호"]];
  function ovUniq(a){ var o = {}, out = []; a.forEach(function(v){ if (v && !o[v]){ o[v] = 1; out.push(v); } }); return out.sort(); }
  function ovRows(){ var out = [];
    OV_SRC.forEach(function(s){ if (!can(s[3], "read")) return; (S.recs[s[3]] || []).forEach(function(x){ var d = x.data || {}, wt = s[0] === "근무형태";
      if (wt && (d.list || "worktype") !== "worktype") return;
      var st = wtStatus(d); if (st === "적용 중") st = "진행 중";
      out.push({ x: x, src: s[0], type: wt ? wtTypes(d).join(", ") : (d.type || ""), name: d.target || "", gender: d.gender || "", org: wt ? wtOrg(d) : (d.org || ""), team: wt ? wtTeam(d) : (d.team || ""),
        start: d.start || "", end: d.end || "", days: d.days || "", ret: d.return_date || "", st: st, prior: !!d.prior, basis: d.basis || "",
        hours: d.weekly_hours || "", tags: d.tags || "", content: d.content || "" }); }); });
    return out; }
  function ovEnd(r){ return r.end || (r.st === "진행 중" || r.st === "예정" ? "9999-12-31" : r.start); }
  function ovMatch(r, f, skip){
    if (skip !== "src" && !f.src[r.src]) return false;
    if (!f.prior && r.prior) return false;
    if (skip !== "type" && f.type && r.type.split(", ").indexOf(f.type) < 0) return false;
    if (f.org && r.org !== f.org) return false; if (f.team && r.team !== f.team) return false; if (f.gender && r.gender !== f.gender) return false;
    if (f.st && (f.st === "active" ? !(r.st === "진행 중" || r.st === "예정") : r.st !== f.st)) return false;
    if ((f.from || f.to) && (!r.start || (f.to && r.start > f.to) || (f.from && ovEnd(r) < f.from))) return false;
    if (f.q){ var q = f.q.trim(); if (q && [r.name, r.org, r.team, r.type, r.basis, r.tags, r.content].join(" ").indexOf(q) < 0) return false; }
    return true; }
  async function renderOverview(arg){
    app.innerHTML = shell('<div class="cat-head"><div class="crumb"><a href="#/">홈</a> › 현황 종합</div><h1><span>📋</span>휴가 · 휴직 · 근무형태 현황 종합</h1><p class="hint" style="margin:4px 0 14px;font-size:13px">휴가 현황 · 휴직·복직 현황 · 근무형태 현황에 등록된 기록을 한 시트로 모았습니다. 필터를 건 결과 그대로 엑셀로 내려받을 수 있고, 행을 누르면 세부 내용이 열립니다.</p></div><div class="cat-wrap"><div class="cat-main" id="cm"><p class="hint">불러오는 중…</p></div></div>', "현황 종합");
    wireShell();
    if (/^\d{4}-\d{2}$/.test(arg || "")){ var d0 = parseD(arg + "-01"); ovF.from = arg + "-01"; ovF.to = ymd(new Date(d0.getFullYear(), d0.getMonth() + 1, 0)); }
    await Promise.all(OV_SRC.filter(function(s){ return can(s[3], "read"); }).map(function(s){ return loadRecs(s[1], s[2]).catch(function(){ return []; }); }));
    drawOverview(); }
  function drawOverview(){
    var host = $("#cm"); if (!host) return; var f = ovF, all = ovRows(), today = todayStr();
    var srcs = OV_SRC.filter(function(s){ return can(s[3], "read"); }).map(function(s){ return s[0]; });
    var base = all.filter(function(r){ return ovMatch(r, f, "src"); });
    var types = ovUniq([].concat.apply([], all.filter(function(r){ return f.src[r.src]; }).map(function(r){ return r.type.split(", "); })));
    var orgs = ovUniq(all.map(function(r){ return r.org; })), teams = ovUniq(all.filter(function(r){ return !f.org || r.org === f.org; }).map(function(r){ return r.team; }));
    function opt(list, cur, first){ return '<option value="">' + first + '</option>' + list.map(function(v){ var k = Array.isArray(v) ? v[0] : v, l = Array.isArray(v) ? v[1] : v; return '<option value="' + esc(k) + '"' + (k === cur ? " selected" : "") + '>' + esc(l) + '</option>'; }).join(""); }
    var y = today.slice(0, 4), m = today.slice(0, 7), mEnd = ymd(new Date(+y, +today.slice(5, 7), 0));
    host.innerHTML = '<div class="mini-stats">' + srcs.map(function(s){ var l = base.filter(function(r){ return r.src === s; }), on = l.filter(function(r){ return r.st === "진행 중"; }).length, pl = l.filter(function(r){ return r.st === "예정"; }).length;
        return '<button class="ms ms-btn' + (f.src[s] ? " on" : "") + '" data-osrc="' + s + '" title="누르면 이 분류를 넣고 뺍니다">' + (f.src[s] ? "☑ " : "☐ ") + s + '<b>' + l.length + '<small style="font-size:11px;font-weight:600;margin-left:2px">건</small></b><small class="hint" style="display:block;font-size:10.5px;font-weight:500">진행 ' + on + ' · 예정 ' + pl + '</small></button>'; }).join("") + '</div>' +
      '<div class="rec-tools ov-tools">' +
        '<select id="oType">' + opt(types, f.type, "전체 구분") + '</select><select id="oOrg">' + opt(orgs, f.org, "전체 소속") + '</select><select id="oTeam">' + opt(teams, f.team, "전체 팀") + '</select>' +
        '<select id="oSt">' + opt([["active", "진행 중 + 예정"], ["진행 중", "진행 중"], ["예정", "예정"], ["종료", "종료"], ["입사 전", "입사 전(타사)"]], f.st, "전체 상태") + '</select>' +
        '<select id="oGen">' + opt([["여", "여"], ["남", "남"]], f.gender, "전체 성별") + '</select>' +
        '<span class="ov-per"><span class="hint">기간</span><input type="date" id="oFrom" value="' + esc(f.from) + '"><span>~</span><input type="date" id="oTo" value="' + esc(f.to) + '">' +
        '<button class="btn sm" data-oper="m">이번 달</button><button class="btn sm" data-oper="y">올해</button><button class="btn sm" data-oper="">전체 기간</button></span>' +
        '<input type="search" id="oQ" placeholder="이름·소속·문서번호·내용 검색" value="' + esc(f.q) + '">' +
        '<label class="hint" style="font-size:12.5px;display:inline-flex;gap:4px;align-items:center"><input type="checkbox" id="oPrior"' + (f.prior ? " checked" : "") + '>입사 전(타사) 기록 포함</label>' +
        '<span class="grow"></span><span class="hint" id="oCnt" style="font-size:12px"></span><button class="btn sm" id="oReset">필터 초기화</button><button class="btn sm primary" id="oXls">⬇ 엑셀 다운로드</button></div>' +
      '<div class="hint" style="font-size:11.5px;margin:-4px 0 8px">기간은 그 기간에 하루라도 걸치는 기록을 보여 줍니다(종료일이 없는 진행 중 기록 포함). 열 제목을 누르면 정렬됩니다.</div><div id="oTbl"></div>';
    var list = [];
    function sortVal(r, k){ return k === "days" ? (parseFloat(r.days) || 0) : String(r[k] || ""); }
    function table(){
      list = all.filter(function(r){ return ovMatch(r, f); }).sort(function(a, b){ var A = sortVal(a, f.sort), B = sortVal(b, f.sort); return (A < B ? -1 : A > B ? 1 : 0) * f.dir || String(b.start).localeCompare(String(a.start)) || a.name.localeCompare(b.name); });
      $("#oCnt").textContent = list.length + "건 · " + ovUniq(list.map(function(r){ return r.name; })).length + "명";
      $("#oTbl").innerHTML = '<div class="tbl-box ov-box"><table class="rec compact"><thead><tr>' + OV_COLS.map(function(c){ return '<th data-osort="' + c[0] + '" class="srt' + (f.sort === c[0] ? " on" : "") + '">' + c[1] + (f.sort === c[0] ? (f.dir > 0 ? " ▲" : " ▼") : "") + '</th>'; }).join("") + '</tr></thead><tbody>' +
        (list.length ? list.map(function(r, i){ return '<tr class="clk' + (r.st === "종료" || r.st === "입사 전" ? " ended" : "") + '" data-oi="' + i + '" tabindex="0">' +
          '<td><span class="badge ' + (r.src === "휴가" ? "info" : r.src === "휴직" ? "warn" : "neutral") + '">' + r.src + '</span></td><td>' + esc(r.type) + '</td><td><b>' + esc(r.name) + '</b></td><td>' + esc(r.gender) + '</td><td>' + esc(r.org) + '</td><td>' + esc(r.team) + '</td>' +
          '<td>' + esc(r.start) + '</td><td>' + esc(r.end) + '</td><td>' + (r.days ? esc(r.days) + "일" : r.hours ? '<span class="hint">주 ' + esc(r.hours) + '시간</span>' : "") + '</td><td>' + esc(r.ret) + '</td>' +
          '<td><span class="badge ' + (r.st === "진행 중" ? "good" : r.st === "예정" ? "warn" : "neutral") + '">' + esc(r.st) + '</span></td><td>' + esc(r.basis) + '</td></tr>'; }).join("")
          : '<tr><td colspan="' + OV_COLS.length + '" class="hint" style="padding:18px">조건에 맞는 기록이 없습니다.</td></tr>') + '</tbody></table></div>';
      $all("#oTbl th[data-osort]").forEach(function(th){ th.onclick = function(){ var k = th.dataset.osort; if (f.sort === k) f.dir = -f.dir; else { f.sort = k; f.dir = k === "start" || k === "end" || k === "ret" || k === "days" ? -1 : 1; } table(); }; });
      $all("#oTbl tr[data-oi]").forEach(function(tr){ function o(){ var r = list[+tr.dataset.oi]; if (r.src === "근무형태") wtDetail(catById("att"), "worktypes", r.x, drawOverview); else genDetail(catById(r.src === "휴가" ? "leave" : "absence"), r.src === "휴가" ? "leave" : "absence", r.x, drawOverview); }
        tr.onclick = o; tr.onkeydown = function(e){ if (e.key === "Enter") o(); }; });
    }
    table();
    $all("[data-osrc]", host).forEach(function(b){ b.onclick = function(){ f.src[b.dataset.osrc] = !f.src[b.dataset.osrc]; f.type = ""; drawOverview(); }; });
    $("#oType").onchange = function(e){ f.type = e.target.value; drawOverview(); };
    $("#oOrg").onchange = function(e){ f.org = e.target.value; f.team = ""; drawOverview(); };
    $("#oTeam").onchange = function(e){ f.team = e.target.value; drawOverview(); };
    $("#oSt").onchange = function(e){ f.st = e.target.value; drawOverview(); };
    $("#oGen").onchange = function(e){ f.gender = e.target.value; drawOverview(); };
    $("#oFrom").onchange = function(e){ f.from = e.target.value; drawOverview(); };
    $("#oTo").onchange = function(e){ f.to = e.target.value; drawOverview(); };
    $all("[data-oper]", host).forEach(function(b){ b.onclick = function(){ var k = b.dataset.oper; f.from = k === "m" ? m + "-01" : k === "y" ? y + "-01-01" : ""; f.to = k === "m" ? mEnd : k === "y" ? y + "-12-31" : ""; drawOverview(); }; });
    $("#oPrior").onchange = function(e){ f.prior = e.target.checked; drawOverview(); };
    $("#oQ").addEventListener("input", function(e){ f.q = e.target.value; table(); });
    $("#oReset").onclick = function(){ ovF = { src: { "휴가": true, "휴직": true, "근무형태": true }, type: "", org: "", team: "", st: "", gender: "", from: "", to: "", q: "", prior: false, sort: "start", dir: -1 }; drawOverview(); };
    $("#oXls").onclick = function(){
      if (!window.XLSX){ alert("엑셀 도구를 불러오지 못했습니다. 새로고침 후 다시 시도하세요."); return; }
      var cols = OV_COLS.concat([["hours", "1주 소정근로시간"], ["tags", "태그"], ["content", "세부 내용"]]);
      var aoa = [cols.map(function(c){ return c[1]; })].concat(list.map(function(r){ return cols.map(function(c){ var v = r[c[0]]; return c[0] === "days" && v !== "" ? (parseFloat(v) || v) : (v == null ? "" : v); }); }));
      var cond = [["현황 종합 내려받기 조건"], [], ["분류", srcs.filter(function(s){ return f.src[s]; }).join(", ")], ["구분", f.type || "전체"], ["소속", f.org || "전체"], ["팀", f.team || "전체"],
        ["상태", f.st === "active" ? "진행 중 + 예정" : (f.st || "전체")], ["성별", f.gender || "전체"], ["기간", (f.from || "처음") + " ~ " + (f.to || "끝")], ["검색어", f.q || "-"], ["입사 전(타사) 기록", f.prior ? "포함" : "제외"], [], ["건수", list.length], ["기준일", today], ["작성", me.name]];
      var wb = XLSX.utils.book_new(), ws = XLSX.utils.aoa_to_sheet(aoa);
      ws["!cols"] = cols.map(function(c){ return { wch: c[0] === "content" ? 60 : c[0] === "type" ? 18 : c[0] === "org" || c[0] === "team" || c[0] === "basis" ? 16 : 11 }; });
      ws["!autofilter"] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(list.length, 1), c: cols.length - 1 } }) };
      XLSX.utils.book_append_sheet(wb, ws, "현황 종합"); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(cond), "조건");
      XLSX.writeFile(wb, "현황종합_" + (f.from || f.to ? (f.from || "") + "~" + (f.to || "") + "_" : "") + today + ".xlsx"); logp("home", "export", "xlsx 현황 종합");
    };
  }

  /* =====================================================================
     휴가 › 연차유급휴가 관리: 연차 선부여 · 퇴직자 연차 정산(회계연도 vs 입사일) · 월별 정산 메일
     ===================================================================== */
  // 공휴일(대체·임시 포함). 자동 메일 스크립트(scripts/send-mail.mjs)에도 같은 표가 있습니다.
  var HO_FIXED = ["01-01", "03-01", "05-05", "06-06", "08-15", "10-03", "10-09", "12-25"];
  var HO_LUNAR = { 2000: ["01-04","01-05","01-06","05-11","09-11","09-12","09-13"], 2001: ["01-24","01-25","01-26","05-01","10-01","10-02","10-03"], 2002: ["02-11","02-12","02-13","05-19","09-20","09-21","09-22"], 2003: ["02-01","02-02","02-03","05-08","09-10","09-11","09-12"], 2004: ["01-21","01-22","01-23","05-26","09-27","09-28","09-29"], 2005: ["02-08","02-09","02-10","05-15","09-17","09-18","09-19"], 2006: ["01-28","01-29","01-30","05-05","10-05","10-06","10-07"], 2007: ["02-17","02-18","02-19","05-24","09-24","09-25","09-26"], 2008: ["02-06","02-07","02-08","05-12","09-13","09-14","09-15"], 2009: ["01-25","01-26","01-27","05-02","10-02","10-03","10-04"], 2010: ["02-13","02-14","02-15","05-21","09-21","09-22","09-23"], 2011: ["02-02","02-03","02-04","05-10","09-11","09-12","09-13"], 2012: ["01-22","01-23","01-24","05-28","09-29","09-30","10-01"], 2013: ["02-09","02-10","02-11","05-17","09-18","09-19","09-20"], 2014: ["01-30","01-31","02-01","05-06","09-07","09-08","09-09"], 2015: ["02-18","02-19","02-20","05-25","09-26","09-27","09-28"], 2016: ["02-07","02-08","02-09","05-14","09-14","09-15","09-16"], 2017: ["01-27","01-28","01-29","05-03","10-03","10-04","10-05"], 2018: ["02-15","02-16","02-17","05-22","09-23","09-24","09-25"], 2019: ["02-04","02-05","02-06","05-12","09-12","09-13","09-14"], 2020: ["01-24","01-25","01-26","04-30","09-30","10-01","10-02"], 2021: ["02-11","02-12","02-13","05-19","09-20","09-21","09-22"], 2022: ["01-31","02-01","02-02","05-08","09-09","09-10","09-11"], 2023: ["01-21","01-22","01-23","05-27","09-28","09-29","09-30"], 2024: ["02-09","02-10","02-11","05-15","09-16","09-17","09-18"], 2025: ["01-28","01-29","01-30","05-05","10-05","10-06","10-07"], 2026: ["02-16","02-17","02-18","05-24","09-24","09-25","09-26"], 2027: ["02-06","02-07","02-08","05-13","10-14","10-15","10-16"], 2028: ["01-26","01-27","01-28","05-02","10-02","10-03","10-04"], 2029: ["02-12","02-13","02-14","05-20","09-21","09-22","09-23"], 2030: ["02-02","02-03","02-04","05-09","09-11","09-12","09-13"] };
  var HO_SUBST = { 2014: ["09-10"], 2016: ["02-10","03-02"], 2017: ["01-30","10-06"], 2018: ["05-07","09-26"], 2019: ["02-07","05-06"], 2020: ["01-27"], 2021: ["02-15","08-16","10-04","10-11"], 2022: ["03-02","10-10"], 2023: ["01-24","05-29"], 2024: ["02-12","05-06","09-18"], 2025: ["03-03","05-06","10-08"], 2026: ["03-02","05-25","08-17","09-28","10-05"], 2027: ["02-09","08-16","10-04","10-11","10-18","12-27"] };
  var HO_TEMP = { 2017: ["05-09","10-02"], 2018: ["06-13"], 2020: ["04-15","08-17"], 2022: ["03-09","06-01"], 2023: ["10-02"], 2024: ["04-10","10-01"], 2025: ["01-27","06-03"], 2026: ["06-03"] };
  var _hoC = {};
  function hoSet(y){ if (!_hoC[y]){ var s = {}; HO_FIXED.concat(HO_LUNAR[y] || [], HO_SUBST[y] || [], HO_TEMP[y] || []).forEach(function(d){ s[y + "-" + d] = 1; }); _hoC[y] = s; } return _hoC[y]; }
  function isHoliday(s){ return !!hoSet(+String(s).slice(0, 4))[String(s).slice(0, 10)]; }
  function isBizDay(s){ var w = parseD(s).getDay(); return w !== 0 && w !== 6 && !isHoliday(s); }
  // 급여일(25일, 주말·공휴일이면 직전 영업일) 기준 영업일 5일 전이 발송일
  function settleSendDate(ym){ var pay = ym + "-25"; while (!isBizDay(pay)) pay = addDay(pay, -1); var d = pay, n = 0; while (n < 5){ d = addDay(d, -1); if (isBizDay(d)) n++; } return { pay: pay, send: d }; }

  /* ---------- 정산 엔진(순수 함수) ---------- */
  var LAW_OLD_END = "2005-07-01";   // 2003.9 개정법 적용 전(구법: 월차·연차 10/8일) — 사업장 규모별 시행일 중 기본값
  var LAW_2018 = "2018-05-29";      // 1년차 15일에서 1년 미만 사용분 공제 규정 삭제(입사 1년이 이날 이후 도래하는 사람부터)
  function r2(x){ return Math.round(x * 100) / 100; }
  function addMon(s, m){ var d = parseD(s), y = d.getFullYear(), mo = d.getMonth() + m, day = d.getDate(); var last = new Date(y, mo + 1, 0).getDate(); return ymd(new Date(y, mo, Math.min(day, last))); }
  function addYr(s, n){ return addMon(s, 12 * n); }
  function dDiff(a, b){ return Math.round((parseD(b) - parseD(a)) / 864e5); }
  function inPeriods(s, ps){ return (ps || []).some(function(p){ return p.start && p.end && s >= p.start && s <= p.end; }); }
  function attOf(a, b, unpaid, absent){ var so = 0, un = 0, ab = 0, d = a;
    while (d <= b){ if (isBizDay(d)){ so++; if (inPeriods(d, unpaid)) un++; else if (inPeriods(d, absent)) ab++; } d = addDay(d, 1); }
    var real = so - un, att = Math.max(0, real - ab); return { so: so, un: un, ab: ab, real: real, att: att, r1: so ? att / so : 1, r2: real ? att / real : 1 }; }
  function fullMonths(a, b, unpaid, absent){ var n = 0, s = a; while (s <= b){ var e = addDay(addMon(s, 1), -1); if (e > b) break; var t = attOf(s, e, unpaid, absent); if (!t.ab && t.real > 0) n++; s = addMon(s, 1); } return n; }
  // 출근율 판단: 80% 이상 전액 → 실질 출근율 80% 이상 비례 → 그 외 개근 월수 × 1일
  function attGrant(base, a, b, P, label){ var hasX = (P.unpaid || []).length || (P.absent || []).length; if (!hasX) return { days: base, note: "" };
    var t = attOf(a, b, P.unpaid, P.absent); if (!t.un && !t.ab) return { days: base, note: "" };
    var pc = function(x){ return (x * 100).toFixed(1) + "%"; }, info = label + " 소정근로일 " + t.so + "일 · 무급 " + t.un + "일 · 결근 " + t.ab + "일";
    if (t.r1 >= 0.8) return { days: base, note: info + " → 출근율 " + pc(t.r1) + "(80% 이상) 전액" };
    if (t.r2 >= 0.8){ var v = r2(base * t.real / t.so); return { days: v, note: info + " → 출근율 " + pc(t.r1) + ", 실질 출근율 " + pc(t.r2) + " → 비례 " + base + "×" + t.real + "/" + t.so + " = " + v + "일" }; }
    var m = fullMonths(a, b, P.unpaid, P.absent); return { days: m, note: info + " → 실질 출근율 " + pc(t.r2) + "(80% 미만) → 개근 " + m + "개월 × 1일" }; }
  function baseNew(yr){ return yr <= 1 ? 15 : Math.min(15 + Math.floor((yr - 1) / 2), 25); }
  function annualCalc(P){
    var J = P.join, L = P.retire, ev = [], fm = +(P.fyMonth || 1), notes = [];
    if (!J || !L || L < J) return null;
    var a1 = addYr(J, 1), era = a1 >= LAW_2018 ? "2018" : J >= "2004-07-01" || a1 >= LAW_OLD_END ? "2003" : "old";
    // ① 월 단위 발생(1년 미만 월차 / 구법 월차) — 두 기준 공통
    var mCnt = 0, k = 1;
    while (k <= 600){ var md2 = addMon(J, k), old = md2 < LAW_OLD_END; if (!old && k > 11) break; if (md2 > L) break;
      var ps = addMon(J, k - 1), pe = addDay(md2, -1), t = attOf(ps, pe, P.unpaid, P.absent), ok = !t.ab && t.real > 0;
      ev.push({ b: "m", date: md2, days: ok ? 1 : 0, label: (old ? "구법 월차 " : "1년 미만 ") + k + "개월째", note: ok ? "" : (t.ab ? "결근 " + t.ab + "일로 미발생" : "근로제공 없음") }); if (ok && !old) mCnt++; k++; }
    var mDed = era === "2003" ? Math.min(15, P.firstYearUsed != null && P.firstYearUsed !== "" ? +P.firstYearUsed : mCnt) : 0;
    if (era === "2003") notes.push("입사 1년이 2018.5.29 전에 도래 → 1년차 15일에서 1년 미만 기간 사용분 " + mDed + "일 공제(개정 전 제60조제3항)");
    if (era === "old") notes.push("2003 개정 전 구법 구간(기본 2005.7.1 전): 월차 매월 1일, 연차 개근 10일·9할 이상 8일 + 근속 가산");
    if (era === "2018") notes.push("2018.5.29 이후 규정: 1년 미만 월 1일(최대 11일)과 1년차 15일을 따로 발생");
    function oldAnnual(base0, a, b, yr){ var t = attOf(a, b, P.unpaid, P.absent), r = t.real ? t.att / t.real : 1; var d0 = r >= 1 ? 10 : r >= 0.9 ? 8 : 0; return { days: d0 ? d0 + Math.max(0, yr - 1) : 0, note: "구법 출근율 " + (r * 100).toFixed(1) + "% → " + (d0 ? d0 + "일 + 가산 " + Math.max(0, yr - 1) + "일" : "미발생") }; }
    // ② 입사일 기준: 매 1년(퇴직일이 기념일 이후 = 1년 + 1일 근로)
    for (var y = 1; y <= 60; y++){ var ad = addYr(J, y); if (ad > L) break; var pa = addYr(J, y - 1), pb = addDay(ad, -1), g;
      if (ad < LAW_OLD_END) g = oldAnnual(0, pa, pb, y);
      else { var base = baseNew(y); g = attGrant(base, pa, pb, P, y + "년차"); if (y === 1 && mDed){ g.note = (g.note ? g.note + " · " : "") + "1년 미만 사용분 " + mDed + "일 공제"; g.days = Math.max(0, r2(g.days - mDed)); } g.note = (g.note || (base + "일" + (y >= 3 ? "(가산 " + (base - 15) + "일 포함)" : ""))); }
      ev.push({ b: "h", date: ad, days: g.days, label: y + "년차(" + pa + "~" + pb + ")", note: g.note }); }
    // ③ 회계연도 기준: 회계연도 시작일마다(입사연도 다음 시작일은 재직일수 비례)
    var g1 = (function(){ var d = parseD(J), s = ymd(new Date(d.getFullYear(), fm - 1, 1)); return s > J ? s : addYr(s, 1); })(), kk = 1, gFirstFull = null;
    for (var gd = g1; gd <= L && kk <= 60; gd = addYr(gd, 1), kk++){ var pa2 = kk === 1 ? J : addYr(gd, -1), pb2 = addDay(gd, -1), gg, lab;
      if (gd < LAW_OLD_END){ gg = oldAnnual(0, pa2, pb2, kk); lab = "구법"; }
      else if (kk === 1){ var days = dDiff(J, gd), bs = days >= 365 ? 15 : r2(15 * days / 365); gg = attGrant(bs, pa2, pb2, P, "첫 회계연도"); gg.note = "15 × 재직 " + days + "일/365 = " + bs + "일" + (gg.note ? " · " + gg.note : ""); lab = "비례"; }
      else { var b2 = baseNew(kk); gg = attGrant(b2, pa2, pb2, P, kk + "번째 회계연도"); gg.note = gg.note || (b2 + "일" + (kk >= 3 ? "(가산 " + (b2 - 15) + "일 포함)" : "")); lab = kk + "년차"; }
      if (mDed && !gFirstFull && gd >= a1){ gFirstFull = gd; gg.days = Math.max(0, r2(gg.days - mDed)); gg.note += " · 1년 미만 사용분 " + mDed + "일 공제"; }
      ev.push({ b: "f", date: gd, days: r2(gg.days), label: gd.slice(0, 4) + " 회계연도(" + lab + ")", note: gg.note }); }
    var sum = function(f){ return r2(ev.filter(f).reduce(function(s, e){ return s + e.days; }, 0)); };
    var mon = sum(function(e){ return e.b === "m"; }), hTot = r2(mon + sum(function(e){ return e.b === "h"; })), fTot = r2(mon + sum(function(e){ return e.b === "f"; }));
    // 퇴직 시점에 쓸 수 있는 회계연도 연차: 퇴직일이 속한 회계연도 발생분 + 아직 소멸 안 된 1년 미만 월차(1년 전 퇴사)
    var fyS = (function(){ var d = parseD(L), s = ymd(new Date(d.getFullYear(), fm - 1, 1)); return s > L ? addYr(s, -1) : s; })();
    var curF = sum(function(e){ return e.b === "f" && e.date >= fyS; }), curM = L < a1 ? mon : 0;
    var used = +P.used || 0, carry = +P.carry || 0, comp = +P.comp || 0, diff = r2(hTot - fTot), diffPay = Math.max(0, diff);
    var final = r2(diffPay + curF + curM - used + carry + comp);
    return { era: era, events: ev, mon: mon, hTotal: hTot, fTotal: fTot, diff: diff, diffPay: diffPay, fyStart: fyS, curF: r2(curF), curM: curM, used: used, carry: carry, comp: comp, final: final, notes: notes };
  }
  // 다우오피스 연동 지점(준비): 미사용 보상휴가를 그룹웨어에서 불러온다. 연동 전에는 수기 입력값을 쓴다.
  async function fetchCompLeave(name, empId){ void name; void empId; return null; }

  /* ---------- 화면 ---------- */
  REC_DEF.advance = { menu: "annual", list: "advance", title: "연차 선부여", noun: "선부여",
    fields: [["org", "사업부", "text"], ["team", "팀", "text"], ["target", "이름", "text"], ["tenure", "1년 미만/이상", "select", ["미만", "이상"]], ["start", "사용 기한 시작", "date"], ["end", "사용 기한 종료", "date"],
      ["basis", "문서번호", "text"], ["days", "선부여 개수(일)", "number"], ["used", "사용 여부", "text", "O / X / 사용 일수"], ["adjusted", "조정 여부", "select", ["O", "X"]], ["next_year", "다음 해 연차(선사용 반영)", "number"], ["note", "특이사항", "textarea"]],
    gen: {} };
  var annSub = "advance", advF = { y: "", org: "", ten: "", adj: "", q: "" }, setF = { y: "", m: "", org: "", q: "" };
  function annRecs(list){ return (S.recs["leave.annual"] || []).filter(function(x){ return x.data.list === list; }); }
  async function renderAnnual(c, sub){
    var host = $("#cm"); annSub = ["advance", "promo", "carry", "month", "settle", "calc"].indexOf(sub) >= 0 ? sub : "advance";
    try { await loadRecs("leave", "annual"); } catch(e){ host.innerHTML = '<div class="banner danger">불러오지 못했습니다: ' + esc(e.message) + '</div>'; return; }
    if (!$("#cm")) return;
    var nav = '<nav class="subtabs">' + [["advance", "연차 선부여"], ["promo", "연차 촉진 현황"], ["carry", "연차 이월 현황"], ["month", "이번 달 정산"], ["settle", "퇴직자 연차 정산"], ["calc", "＋ 정산 추가(계산)"], ["mail", "정산 메일 설정 ↗"]].map(function(t){ return '<a href="' + (t[0] === "mail" ? "#/automail/settle" : "#/c/leave/annual/" + t[0]) + '" title="' + (t[0] === "mail" ? "자동 메일 › 퇴직자 연차 정산 메일로 이동" : "") + '" class="' + (annSub === t[0] ? "on" : "") + '">' + t[1] + (t[0] === "advance" || t[0] === "promo" || t[0] === "carry" ? ' <span class="hint">' + annRecs(t[0]).length + '</span>' : t[0] === "settle" ? ' <span class="hint">' + annRecs("settle").length + '</span>' : '') + '</a>'; }).join("") + '</nav>';
    if (annSub === "advance") drawAdvance(c, nav); else if (annSub === "promo") drawPromo(c, nav); else if (annSub === "carry") drawCarry(c, nav); else if (annSub === "month") drawSettleMonth(c, nav); else if (annSub === "settle") drawSettleList(c, nav); else drawSettleCalc(c, nav, null);
  }
  function advUsed(d){ var u = String(d.used == null ? "" : d.used).trim(); if (/^o$/i.test(u)) return +d.days || 0; if (/^x$/i.test(u) || !u) return 0; var n = parseFloat(u); return isNaN(n) ? 0 : n; }
  function drawAdvance(c, nav){
    var host = $("#cm"), all = annRecs("advance"), f = advF, w = can("leave.annual", "write");
    var years = ovUniq(all.map(function(x){ return String(x.data.start || "").slice(0, 4); })), orgs = ovUniq(all.map(function(x){ return x.data.org || ""; }));
    var list = all.filter(function(x){ var d = x.data; return (!f.y || String(d.start || "").slice(0, 4) === f.y) && (!f.org || d.org === f.org) && (!f.ten || d.tenure === f.ten) && (!f.adj || (f.adj === "O" ? d.adjusted === "O" : d.adjusted !== "O")) && (!f.q || [d.target, d.team, d.org, d.basis, d.note].join(" ").indexOf(f.q) >= 0); })
      .sort(function(a, b){ return String(a.data.target).localeCompare(String(b.data.target)) || String(a.data.start || "").localeCompare(String(b.data.start || "")); });
    var byName = {}; list.forEach(function(x){ var k = x.data.target + "|" + String(x.data.start || "").slice(0, 4); (byName[k] = byName[k] || []).push(x); });
    var tot = r2(list.reduce(function(s, x){ return s + (+x.data.days || 0); }, 0)), people = Object.keys(byName).length, notAdj = list.filter(function(x){ return x.data.adjusted !== "O"; }).length;
    var over = Object.keys(byName).filter(function(k){ var l = byName[k], t = l.reduce(function(s, x){ return s + (+x.data.days || 0); }, 0), ten = l[l.length - 1].data.tenure; return ten === "이상" ? t > 5 : t > 11; });
    function opt(l, cur, first){ return '<option value="">' + first + '</option>' + l.map(function(v){ var k = Array.isArray(v) ? v[0] : v, lb = Array.isArray(v) ? v[1] : v; return '<option value="' + esc(k) + '"' + (k === cur ? " selected" : "") + '>' + esc(lb) + '</option>'; }).join(""); }
    host.innerHTML = nav + '<div class="hint" style="font-size:12.5px;margin:-4px 0 12px">다음 해 연차를 미리 당겨 쓴 기록입니다(운영 기준: 1년 이상자 최대 5개, 1년 미만자는 1년 미만 발생분 11개 범위). 같은 사람 · 같은 연도 기록은 이름별 합계로 묶어 보여 주고, 기준을 넘으면 붉게 표시합니다. 행을 누르면 수정할 수 있습니다.</div>' +
      '<div class="kpis" style="grid-template-columns:repeat(4,minmax(0,1fr));margin-bottom:12px">' + [["선부여 건수", list.length + "<small>건</small>", "필터 결과"], ["인원", people + "<small>명</small>", "이름 · 연도 기준"], ["선부여 합계", tot + "<small>일</small>", ""], ["조정 안 됨", notAdj + "<small>건</small>", over.length ? "기준 초과 " + over.length + "명" : "기준 초과 없음"]].map(function(k){ return '<div class="kpi"><div class="k">' + k[0] + '</div><div class="v">' + k[1] + '</div><div class="s">' + k[2] + '</div></div>'; }).join("") + '</div>' +
      '<div class="rec-tools"><select id="aY">' + opt(years, f.y, "전체 연도") + '</select><select id="aOrg">' + opt(orgs, f.org, "전체 사업부") + '</select><select id="aTen">' + opt([["미만", "1년 미만"], ["이상", "1년 이상"]], f.ten, "1년 미만/이상") + '</select><select id="aAdj">' + opt([["O", "조정 완료"], ["X", "조정 안 됨"]], f.adj, "조정 여부") + '</select>' +
        '<input type="search" id="aQ" placeholder="이름·팀·문서번호 검색" value="' + esc(f.q) + '"><span class="grow"></span><button class="btn sm" id="aXls">⬇ 엑셀 다운로드</button>' + (w ? '<button class="btn sm primary" id="aAdd">+ 선부여 추가</button>' : '') + '</div>' +
      '<div class="tbl-box"><table class="rec compact"><thead><tr><th>사업부</th><th>팀</th><th>이름</th><th>1년 미만/이상</th><th>사용 기한</th><th>문서번호</th><th>선부여</th><th>이름별 합계</th><th>사용</th><th>조정</th><th>다음 해 연차</th><th>특이사항</th></tr></thead><tbody>' +
      (list.length ? list.map(function(x){ var d = x.data, k = d.target + "|" + String(d.start || "").slice(0, 4), grp = byName[k], first = grp[0] === x, t = r2(grp.reduce(function(s, y){ return s + (+y.data.days || 0); }, 0)), bad = over.indexOf(k) >= 0;
        return '<tr class="clk" data-aid="' + x.id + '" tabindex="0"><td>' + esc(d.org) + '</td><td>' + esc(d.team) + '</td><td><b>' + esc(d.target) + '</b></td><td>' + esc(d.tenure ? "1년 " + d.tenure : "") + '</td><td>' + esc((d.start || "") + (d.end && d.end !== d.start ? " ~ " + d.end : "")) + '</td><td class="hint" style="font-size:12px">' + esc(d.basis) + '</td><td>' + esc(d.days) + '일</td>' +
          '<td>' + (first ? '<b' + (bad ? ' style="color:var(--danger-700)"' : '') + '>' + t + '일</b>' + (grp.length > 1 ? ' <span class="hint">(' + grp.length + '건)</span>' : '') + (bad ? ' <span class="badge danger">기준 초과</span>' : '') : '<span class="hint">〃</span>') + '</td>' +
          '<td>' + esc(d.used) + '</td><td>' + (d.adjusted === "O" ? '<span class="badge good">완료</span>' : '<span class="badge warn">미조정</span>') + '</td><td>' + esc(d.next_year == null ? "" : d.next_year) + '</td><td style="max-width:260px">' + esc(d.note) + '</td></tr>'; }).join("")
        : '<tr><td colspan="12" class="hint" style="padding:18px">해당하는 기록이 없습니다.</td></tr>') + '</tbody></table></div>';
    function re(){ drawAdvance(c, nav); }
    $("#aY").onchange = function(e){ f.y = e.target.value; re(); }; $("#aOrg").onchange = function(e){ f.org = e.target.value; re(); }; $("#aTen").onchange = function(e){ f.ten = e.target.value; re(); }; $("#aAdj").onchange = function(e){ f.adj = e.target.value; re(); };
    $("#aQ").addEventListener("change", function(e){ f.q = e.target.value; re(); });
    $all("tr[data-aid]", host).forEach(function(tr){ tr.onclick = function(){ if (!w) return; openRecord(c, "advance", all.filter(function(x){ return x.id === tr.dataset.aid; })[0], re); }; });
    if ($("#aAdd")) $("#aAdd").onclick = function(){ openRecord(c, "advance", null, re, { tenure: "이상" }); };
    $("#aXls").onclick = function(){ if (!window.XLSX){ alert("엑셀 도구를 불러오지 못했습니다."); return; }
      var cols = [["org", "사업부"], ["team", "팀"], ["target", "이름"], ["tenure", "1년 미만/이상"], ["start", "사용 기한 시작"], ["end", "사용 기한 종료"], ["basis", "문서번호"], ["days", "선부여 개수"], ["used", "사용 여부"], ["adjusted", "조정 여부"], ["next_year", "다음 해 연차(선사용 반영)"], ["note", "특이사항"]];
      var ws = XLSX.utils.aoa_to_sheet([cols.map(function(x){ return x[1]; })].concat(list.map(function(x){ return cols.map(function(k){ var v = x.data[k[0]]; return v == null ? "" : v; }); })));
      var wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "연차 선부여"); XLSX.writeFile(wb, "연차선부여_" + todayStr() + ".xlsx"); };
  }
  /* ---------- 연차 촉진 현황 · 연차 이월 현황 (엑셀 업로드) ---------- */
  var PROMO_ROUNDS = ["1년 이상", "1년 미만", "지정통보", "제외", "전체 현황", "기타"];
  var CARRY_ST = ["확인 대기", "서약 완료", "이월 완료", "수당 정산"];
  REC_DEF.promo = { menu: "annual", list: "promo", title: "연차 촉진 현황", noun: "촉진 대상",
    fields: [["year", "연도", "number"], ["round", "구분", "select", PROMO_ROUNDS], ["org", "사업부", "text"], ["hq", "본부", "text"], ["office", "실", "text"], ["team", "팀", "text"], ["emp_id", "사번", "text"], ["target", "이름", "text"], ["position", "직책", "text"], ["join", "입사일", "date"],
      ["gen", "발생 연차", "number"], ["used", "사용 연차", "number"], ["future", "미래 상신 연차", "number"], ["used_base", "기준일까지 사용", "number"], ["remain", "촉진·지정 대상(잔여)", "number"],
      ["pledge", "서약서 발송", "text", "O / X"], ["plan_req", "사용계획서 요청", "text", "O / X"], ["plan_done", "사용계획서 작성", "text", "O / X"], ["submitted", "연차 상신", "text", "O / X"], ["proxy", "부재기안 대리상신", "text"], ["notice", "지정통보", "text", "O / X"], ["rate", "사용률(%)", "number"], ["note", "비고", "textarea"]],
    gen: {} };
  REC_DEF.carry = { menu: "annual", list: "carry", title: "연차 이월 현황", noun: "이월 대상",
    fields: [["year", "연도(잔여 발생 연도)", "number"], ["base_date", "기준일", "date"], ["org", "사업부", "text"], ["hq", "본부", "text"], ["office", "실", "text"], ["team", "팀", "text"], ["emp_id", "사번", "text"], ["target", "이름", "text"], ["position", "직책", "text"], ["join", "입사일", "date"],
      ["gen", "발생 연차", "number"], ["used", "사용 연차", "number"], ["remain", "잔여 연차", "number"], ["carry_days", "이월 일수", "number"], ["rate", "사용률(%)", "number"],
      ["boss", "상위직책자", "text"], ["head_ok", "본부장 확인", "text"], ["pledge", "이월서약서 서명", "text", "O / X"], ["plan_done", "연차사용계획서 작성", "text", "O / X"], ["status", "처리 상태", "select", CARRY_ST], ["note", "비고", "textarea"]],
    gen: {} };
  var promoF = { y: "", r: "1년 이상", org: "", q: "", flt: "" }, carryF = { y: "", st: "", q: "" };
  function annYes(v){ return /^(o|ㅇ|y|yes|완료|✔|✓|발송|작성|상신|서명|확인)/i.test(String(v == null ? "" : v).trim()); }
  function annNum(v){ var n = parseFloat(v); return isNaN(n) ? 0 : n; }
  function annCell(v, rate){
    var s = String(v == null ? "" : v).replace(/\u3000/g, " ").trim(); if (!s || s === "-") return "";
    var dm = s.match(/^(\d{4})[.\-\/]\s*(\d{1,2})[.\-\/]\s*(\d{1,2})\.?$/); if (dm) return dm[1] + "-" + pad(+dm[2]) + "-" + pad(+dm[3]);
    if (/^ㅇ$/.test(s)) return "O";
    var pm = s.match(/^(-?[\d,]*\.?\d+)\s*%$/); if (pm) return Math.round(parseFloat(pm[1].replace(/,/g, "")) * 10) / 10;
    if (/^-?[\d,]*\.?\d+$/.test(s)){ var n = parseFloat(s.replace(/,/g, "")); if (rate && Math.abs(n) <= 1.5) return Math.round(n * 1000) / 10; return Math.round(n * 100) / 100; }
    return s;
  }
  function annHdrMap(hdr){
    var rules = [["_skip", /^(no\.?|번호)$/i], ["target", /^(이름|성명)$/], ["emp_id", /사번/], ["org", /^\**\s*사업부$/], ["hq", /^본부$/], ["office", /^실$/], ["team", /^(팀|부서|팀\/파트)$/], ["position", /^직책$/], ["join", /^입사일$/], ["kind", /^구분$/],
      ["real_used", /\(진짜\)\s*사용/], ["real_remain", /\(진짜\)\s*잔여/], ["gen", /발생/], ["used_base", /까지\s*사용|미사용\s*연차/], ["used", /사용\s*연차|연차사용일/], ["future", /미래/],
      ["carry_days", /이월\s*연차/], ["pay_days", /연차수당/], ["remain", /7월\s*촉진|지정통보\s*연차|잔여/], ["remain2", /촉진\s*연차/],
      ["pledge", /서약서|이월동의서/], ["plan_req", /계획서.*요청/], ["plan_done", /계획서/], ["submitted", /상신\s*여부|상신여부/], ["proxy", /대리\s*상신/], ["notice", /^지정통보$|연차\s*지정\s*여부/], ["mailed", /메일\s*발송/],
      ["rate", /사용률/], ["boss", /상위\s*직책자|^직책자$/], ["head_ok", /본부장/], ["deadline", /사용\s*기한/], ["note", /^비고$/]];
    var map = [], used = {};
    hdr.forEach(function(h, i){ h = String(h || "").replace(/["“”]/g, "").replace(/\s+/g, " ").trim(); map[i] = null; if (!h) return; if (/이메일|^메일$|개인\s*메일|주민/.test(h)) return;
      for (var k = 0; k < rules.length; k++){ var f = rules[k][0]; if (!used[f] && rules[k][1].test(h)){ if (f !== "_skip"){ used[f] = 1; map[i] = f; } return; } }
      map[i] = "x:" + h; });
    return map;
  }
  function annSheetRows(aoa){
    var hi = -1; for (var i = 0; i < Math.min(40, aoa.length); i++){ if (aoa[i].some(function(c){ return /^(이름|성명)$/.test(String(c).trim()); })){ hi = i; break; } }
    if (hi < 0) return { hi: -1, rows: [] };
    var map = annHdrMap(aoa[hi]), rows = [];
    aoa.slice(hi + 1).forEach(function(r){ var o = {}, ex = {};
      map.forEach(function(f, i){ if (!f) return; var v = annCell(r[i], f === "rate"); if (v === "" || (typeof v === "string" && /@/.test(v))) return; if (f.indexOf("x:") === 0) ex[f.slice(2)] = v; else o[f] = v; });
      if (!o.target || typeof o.target !== "string" || /^(합계|소계|계)$/.test(o.target)) return;
      if (o.remain == null && o.remain2 != null){ o.remain = o.remain2; } delete o.remain2;
      if (Object.keys(ex).length) o.extra = ex; rows.push(o); });
    return { hi: hi, head: aoa[hi], map: map, rows: rows };
  }
  function annGuessRound(name){ return /지정통보/.test(name) ? "지정통보" : /제외/.test(name) ? "제외" : /촉진\s*인원/.test(name) ? "전체 현황" : /미만|차이나는/.test(name) ? "1년 미만" : /이상|대상자/.test(name) ? "1년 이상" : "기타"; }
  function annGuessYear(name){ var m = String(name).match(/(20\d\d|\d\d)\s*년/); return m ? (m[1].length === 2 ? 2000 + +m[1] : +m[1]) : new Date().getFullYear(); }
  function annImport(kind, done){
    if (!window.XLSX){ alert("엑셀 도구를 불러오지 못했습니다."); return; }
    var m = showModal('<h3>' + (kind === "promo" ? "연차 촉진 현황" : "연차 이월 현황") + ' · 엑셀 올리기</h3><p class="hint" style="font-size:12.5px">「이름」 제목이 있는 줄을 자동으로 찾아 그 아래를 읽습니다. 같은 연도' + (kind === "promo" ? "·구분" : "") + '에 같은 사람(사번, 없으면 이름)이 있으면 새 값으로 고치고, 없으면 추가합니다. 시트에 없는 기존 기록은 지우지 않습니다. 메일 주소·주민번호 열은 저장하지 않습니다.</p>' +
      '<input type="file" id="aiF" accept=".xlsx,.xls"><div id="aiB" style="margin-top:10px"></div><div class="modal-actions"><button class="btn" id="aiX">닫기</button><button class="btn primary" id="aiS" disabled>저장</button></div>', "wide");
    $("#aiX", m).onclick = function(){ m.remove(); };
    var sheets = [];
    $("#aiF", m).onchange = async function(e){ var f = e.target.files[0]; if (!f) return; var wb;
      try { wb = XLSX.read(await f.arrayBuffer(), { type: "array", cellDates: false }); } catch(err){ $("#aiB", m).innerHTML = '<div class="banner danger">파일을 읽지 못했습니다: ' + esc(err.message) + '</div>'; return; }
      sheets = wb.SheetNames.map(function(n){ var aoa = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: "", raw: false, dateNF: "yyyy-mm-dd" }), p = annSheetRows(aoa);
        var isCarry = /이월|잔여연차/.test(n);
        return { name: n, p: p, use: false, year: annGuessYear(n), round: annGuessRound(n), hidden: wb.Workbook && wb.Workbook.Sheets && (wb.Workbook.Sheets[wb.SheetNames.indexOf(n)] || {}).Hidden, fit: kind === "carry" ? isCarry : !isCarry && /촉진|지정통보|제외/.test(n) }; }).filter(function(s){ return s.p.rows.length; });
      if (!sheets.length){ $("#aiB", m).innerHTML = '<div class="banner danger">「이름」 제목이 있는 시트를 찾지 못했습니다.</div>'; return; }
      sheets.forEach(function(s){ s.use = s.fit && !s.hidden; }); draw(); };
    function draw(){
      $("#aiB", m).innerHTML = '<div class="tbl-box"><table class="rec compact" style="min-width:0"><thead><tr><th>올리기</th><th>시트</th><th>인원</th><th>연도</th>' + (kind === "promo" ? '<th>구분</th>' : '<th>기준일</th>') + '<th>읽은 열</th></tr></thead><tbody>' +
        sheets.map(function(s, i){ var cols = s.p.map.filter(function(f){ return f && f.indexOf("x:") !== 0; }).map(function(f){ var d = REC_DEF[kind].fields.filter(function(x){ return x[0] === f; })[0]; return d ? d[1] : f; });
          return '<tr><td><input type="checkbox" data-u="' + i + '"' + (s.use ? " checked" : "") + '></td><td><b>' + esc(s.name) + '</b>' + (s.hidden ? ' <span class="hint">(숨김)</span>' : '') + '</td><td>' + s.p.rows.length + '명</td><td><input type="number" data-y="' + i + '" value="' + s.year + '" style="width:76px"></td>' +
            (kind === "promo" ? '<td><select data-r="' + i + '">' + PROMO_ROUNDS.map(function(r){ return '<option' + (r === s.round ? " selected" : "") + '>' + r + '</option>'; }).join("") + '</select></td>' : '<td><input type="date" data-b="' + i + '" value="' + esc(s.base || "") + '"></td>') +
            '<td class="hint" style="font-size:11.5px;max-width:320px">' + esc(cols.join(" · ")) + '</td></tr>'; }).join("") + '</tbody></table></div><p class="hint" id="aiN" style="font-size:12.5px"></p>';
      $all("[data-u]", m).forEach(function(cb){ cb.onchange = function(){ sheets[+cb.dataset.u].use = cb.checked; cnt(); }; });
      $all("[data-y]", m).forEach(function(el){ el.onchange = function(){ sheets[+el.dataset.y].year = +el.value; cnt(); }; });
      $all("[data-r]", m).forEach(function(el){ el.onchange = function(){ sheets[+el.dataset.r].round = el.value; cnt(); }; });
      $all("[data-b]", m).forEach(function(el){ el.onchange = function(){ sheets[+el.dataset.b].base = el.value; }; });
      cnt();
    }
    function keyOf(d){ return [d.list, d.year, kind === "promo" ? d.round : "", d.emp_id ? "#" + d.emp_id : String(d.target).replace(/\s/g, "")].join("|"); }
    function plan(){ var ex = {}; annRecs(kind).forEach(function(x){ ex[keyOf(x.data)] = x; }); var ins = [], upd = [], seen = {};
      sheets.forEach(function(s){ if (!s.use) return; s.p.rows.forEach(function(o){ var d = Object.assign({ list: kind, year: s.year, source: "엑셀 · " + s.name }, o);
        if (kind === "promo") d.round = s.round; else { if (s.base) d.base_date = s.base; if (d.remain != null && d.carry_days == null && /이월대상/.test(s.name)) d.carry_days = d.remain; d.status = /완료/.test(s.name) ? "이월 완료" : annYes(d.pledge) ? "서약 완료" : "확인 대기"; }
        if (d.rate == null && d.gen) d.rate = Math.round(annNum(d.used) / annNum(d.gen) * 1000) / 10;
        var k = keyOf(d); if (seen[k]) return; seen[k] = 1; var x = ex[k]; if (x){ var nd = Object.assign({}, x.data, d); if (kind === "carry" && x.data.status) nd.status = x.data.status; upd.push({ x: x, d: nd }); } else ins.push(d); }); });
      return { ins: ins, upd: upd }; }
    function cnt(){ var p = plan(); $("#aiN", m).innerHTML = '새로 추가 <b>' + p.ins.length + '명</b> · 기존 기록 갱신 <b>' + p.upd.length + '명</b>'; $("#aiS", m).disabled = !(p.ins.length + p.upd.length); }
    $("#aiS", m).onclick = async function(){ var p = plan(), b = $("#aiS", m); b.disabled = true; b.textContent = "저장 중…";
      try {
        for (var i = 0; i < p.ins.length; i += 300){ var r = await sb.from("portal_records").insert(p.ins.slice(i, i + 300).map(function(d){ return { cat: "leave", menu: "annual", data: d, updated_by: me.email }; })).select("*"); if (r.error) throw r.error; S.recs["leave.annual"] = S.recs["leave.annual"].concat(r.data); }
        var now = new Date().toISOString();
        for (var j = 0; j < p.upd.length; j++){ var u = p.upd[j], r2x = await sb.from("portal_records").update({ data: u.d, updated_by: me.email, updated_at: now }).eq("id", u.x.id).select("*"); if (r2x.error) throw r2x.error; if (r2x.data && r2x.data[0]) Object.assign(u.x, r2x.data[0]); }
        logChange("leave.annual", "add", (kind === "promo" ? "연차 촉진 현황" : "연차 이월 현황") + " 엑셀 반영 · 추가 " + p.ins.length + " · 갱신 " + p.upd.length, {}, {});
        m.remove(); toast("추가 " + p.ins.length + "명 · 갱신 " + p.upd.length + "명 반영했습니다."); done();
      } catch(err){ alert("저장하지 못했습니다: " + (err.message || err)); b.disabled = false; b.textContent = "저장"; } };
  }
  function annOpt(l, cur, first){ return (first != null ? '<option value="">' + first + '</option>' : '') + l.map(function(v){ var k = Array.isArray(v) ? v[0] : v, lb = Array.isArray(v) ? v[1] : v; return '<option value="' + esc(k) + '"' + (String(k) === String(cur) ? " selected" : "") + '>' + esc(lb) + '</option>'; }).join(""); }
  function annYN(v){ if (v == null || v === "") return '<span class="hint">-</span>'; return annYes(v) ? '<span class="badge good">' + esc(/^(o|ㅇ)$/i.test(String(v)) ? "O" : v) + '</span>' : /^x$/i.test(String(v)) ? '<span class="badge warn">X</span>' : esc(v); }
  function drawPromo(c, nav){
    var host = $("#cm"), all = annRecs("promo"), f = promoF, w = can("leave.annual", "write");
    var years = ovUniq(all.map(function(x){ return String(x.data.year || ""); })).reverse(); if (!f.y && years.length) f.y = years[0];
    var inY = all.filter(function(x){ return String(x.data.year) === String(f.y); }), rounds = PROMO_ROUNDS.filter(function(r){ return inY.some(function(x){ return x.data.round === r; }); });
    if (rounds.length && rounds.indexOf(f.r) < 0) f.r = rounds[0];
    var inR = inY.filter(function(x){ return x.data.round === f.r; }), orgs = ovUniq(inR.map(function(x){ return x.data.org || ""; }));
    var FL = [["pledge", "서약서 미발송"], ["plan_done", "계획서 미작성"], ["submitted", "연차 미상신"], ["notice", "지정통보 안 됨"], ["left", "잔여 있음"]];
    var list = inR.filter(function(x){ var d = x.data; return (!f.org || d.org === f.org) && (!f.q || [d.target, d.team, d.hq, d.office, d.emp_id, d.note].join(" ").indexOf(f.q) >= 0) &&
      (!f.flt || (f.flt === "left" ? annNum(d.remain) > 0 : !annYes(d[f.flt]))); })
      .sort(function(a, b){ return String(a.data.org || "").localeCompare(String(b.data.org || "")) || String(a.data.team || "").localeCompare(String(b.data.team || "")) || String(a.data.target).localeCompare(String(b.data.target)); });
    var COLS = [["org", "사업부"], ["team", "팀"], ["target", "이름"], ["position", "직책"], ["join", "입사일"], ["kind", "구분"], ["gen", "발생"], ["used", "사용"], ["future", "미래 상신"], ["used_base", "기준일까지 사용"], ["remain", "촉진·지정 대상"], ["real_remain", "실제 잔여"], ["pledge", "서약서"], ["plan_req", "계획서 요청"], ["plan_done", "계획서 작성"], ["submitted", "연차 상신"], ["proxy", "대리상신"], ["notice", "지정통보"], ["rate", "사용률"], ["note", "비고"]];
    var cols = COLS.filter(function(k){ return ["org", "team", "target"].indexOf(k[0]) >= 0 || inR.some(function(x){ var v = x.data[k[0]]; return v != null && v !== ""; }); });
    var YN = ["pledge", "plan_req", "plan_done", "submitted", "notice"], ynCols = YN.filter(function(k){ return cols.some(function(c2){ return c2[0] === k; }); });
    var gen = r2(list.reduce(function(s, x){ return s + annNum(x.data.gen); }, 0)), used = r2(list.reduce(function(s, x){ return s + annNum(x.data.used); }, 0)), left = list.filter(function(x){ return annNum(x.data.remain) > 0; }).length;
    var byOrg = {}; list.forEach(function(x){ var o = x.data.org || "-", v = byOrg[o] = byOrg[o] || { n: 0, g: 0, u: 0 }; v.n++; v.g += annNum(x.data.gen); v.u += annNum(x.data.used); ynCols.forEach(function(k){ v[k] = (v[k] || 0) + (annYes(x.data[k]) ? 1 : 0); }); });
    var LB = { pledge: "서약서", plan_req: "계획서 요청", plan_done: "계획서 작성", submitted: "연차 상신", notice: "지정통보" };
    host.innerHTML = nav + '<div class="hint" style="font-size:12.5px;margin:-4px 0 12px">연도·구분별 연차 사용 촉진 진행 현황입니다. 「엑셀 올리기」로 촉진 시트를 그대로 올리면 같은 사람은 갱신하고 새 사람은 추가합니다. 행을 누르면 고칠 수 있습니다.</div>' +
      '<div class="rec-tools"><select id="pY">' + (years.length ? annOpt(years, f.y) : '<option value="">연도 없음</option>') + '</select>' + rounds.map(function(r){ return '<button class="chip-btn' + (r === f.r ? " on" : "") + '" data-rd="' + esc(r) + '">' + esc(r) + ' <span class="hint">' + inY.filter(function(x){ return x.data.round === r; }).length + '</span></button>'; }).join("") +
        '<span class="grow"></span><button class="btn sm" id="pXls">⬇ 엑셀 다운로드</button>' + (w ? '<button class="btn sm" id="pUp">⬆ 엑셀 올리기</button><button class="btn sm primary" id="pAdd">+ 추가</button>' : '') + '</div>' +
      (all.length ? '<div class="kpis" style="grid-template-columns:repeat(4,minmax(0,1fr));margin:10px 0 12px">' + [["대상 인원", list.length + "<small>명</small>", f.r + " · 필터 결과"], ["발생 · 사용", gen + " / " + used + "<small>일</small>", "사용률 " + (gen ? Math.round(used / gen * 1000) / 10 : 0) + "%"], ["잔여(촉진·지정 대상) 있음", left + "<small>명</small>", ""], [ynCols.length ? LB[ynCols[ynCols.length - 1]] + " 완료" : "진행 항목", ynCols.length ? list.filter(function(x){ return annYes(x.data[ynCols[ynCols.length - 1]]); }).length + "<small>명</small>" : "-", ynCols.length ? pc(list.filter(function(x){ return annYes(x.data[ynCols[ynCols.length - 1]]); }).length, list.length) + "%" : ""]].map(function(k){ return '<div class="kpi"><div class="k">' + k[0] + '</div><div class="v">' + k[1] + '</div><div class="s">' + k[2] + '</div></div>'; }).join("") + '</div>' +
        (Object.keys(byOrg).length > 1 ? '<div class="tbl-box" style="margin-bottom:12px"><table class="rec compact" style="min-width:0"><thead><tr><th>사업부</th><th>인원</th><th>사용률</th>' + ynCols.map(function(k){ return '<th>' + LB[k] + '</th>'; }).join("") + '</tr></thead><tbody>' +
          Object.keys(byOrg).sort().map(function(o){ var v = byOrg[o]; return '<tr><td><b>' + esc(o) + '</b></td><td>' + v.n + '명</td><td>' + (v.g ? Math.round(v.u / v.g * 1000) / 10 : 0) + '%</td>' + ynCols.map(function(k){ var p2 = pc(v[k], v.n); return '<td>' + v[k] + '명 <span class="hint">(' + p2 + '%)</span></td>'; }).join("") + '</tr>'; }).join("") + '</tbody></table></div>' : '') : '') +
      '<div class="rec-tools"><select id="pOrg">' + annOpt(orgs, f.org, "전체 사업부") + '</select><select id="pFl">' + annOpt(FL.filter(function(x){ return x[0] === "left" || ynCols.indexOf(x[0]) >= 0; }), f.flt, "전체 진행 상태") + '</select><input type="search" id="pQ" placeholder="이름·팀·사번 검색" value="' + esc(f.q) + '"></div>' +
      '<div class="tbl-box"><table class="rec compact"><thead><tr>' + cols.map(function(k){ return '<th>' + k[1] + '</th>'; }).join("") + '</tr></thead><tbody>' +
      (list.length ? list.map(function(x){ var d = x.data; return '<tr class="clk" data-pid="' + x.id + '" tabindex="0">' + cols.map(function(k){ var v = d[k[0]];
          if (YN.indexOf(k[0]) >= 0) return '<td>' + annYN(v) + '</td>'; if (k[0] === "target") return '<td><b>' + esc(v) + '</b></td>'; if (k[0] === "rate") return '<td>' + (v === "" || v == null ? "" : esc(v) + "%") + '</td>';
          if (k[0] === "remain") return '<td>' + (annNum(v) > 0 ? '<b style="color:var(--accent-700)">' + esc(v) + '</b>' : esc(v == null ? "" : v)) + '</td>'; if (k[0] === "note") return '<td style="max-width:220px">' + esc(v) + '</td>';
          return '<td>' + esc(v == null ? "" : v) + '</td>'; }).join("") + '</tr>'; }).join("")
        : '<tr><td colspan="' + cols.length + '" class="hint" style="padding:18px">' + (all.length ? "해당하는 기록이 없습니다." : "아직 촉진 현황이 없습니다. 「⬆ 엑셀 올리기」로 촉진 시트를 올려 주세요.") + '</td></tr>') + '</tbody></table></div>';
    function re(){ drawPromo(c, nav); }
    $("#pY").onchange = function(e){ f.y = e.target.value; f.org = ""; re(); }; $all("[data-rd]", host).forEach(function(b){ b.onclick = function(){ f.r = b.dataset.rd; f.org = ""; f.flt = ""; re(); }; });
    $("#pOrg").onchange = function(e){ f.org = e.target.value; re(); }; $("#pFl").onchange = function(e){ f.flt = e.target.value; re(); }; $("#pQ").addEventListener("change", function(e){ f.q = e.target.value; re(); });
    $all("tr[data-pid]", host).forEach(function(tr){ tr.onclick = function(){ if (!w) return; openRecord(c, "promo", all.filter(function(x){ return x.id === tr.dataset.pid; })[0], re); }; });
    if ($("#pAdd")) $("#pAdd").onclick = function(){ openRecord(c, "promo", null, re, { year: +f.y || new Date().getFullYear(), round: f.r }); };
    if ($("#pUp")) $("#pUp").onclick = function(){ annImport("promo", re); };
    $("#pXls").onclick = function(){ if (!window.XLSX){ alert("엑셀 도구를 불러오지 못했습니다."); return; }
      var ws = XLSX.utils.aoa_to_sheet([cols.map(function(k){ return k[1]; })].concat(list.map(function(x){ return cols.map(function(k){ var v = x.data[k[0]]; return v == null ? "" : v; }); })));
      var wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "연차 촉진"); XLSX.writeFile(wb, "연차촉진현황_" + f.y + "_" + f.r + "_" + todayStr() + ".xlsx"); };
  }
  function drawCarry(c, nav){
    var host = $("#cm"), all = annRecs("carry"), f = carryF, w = can("leave.annual", "write");
    var years = ovUniq(all.map(function(x){ return String(x.data.year || ""); })).reverse(); if (!f.y && years.length) f.y = years[0];
    var inY = all.filter(function(x){ return String(x.data.year) === String(f.y); });
    var list = inY.filter(function(x){ var d = x.data; return (!f.st || (d.status || "확인 대기") === f.st) && (!f.q || [d.target, d.team, d.org, d.boss, d.note].join(" ").indexOf(f.q) >= 0); })
      .sort(function(a, b){ return String(a.data.org || "").localeCompare(String(b.data.org || "")) || String(a.data.target).localeCompare(String(b.data.target)); });
    var stN = {}; inY.forEach(function(x){ var s = x.data.status || "확인 대기"; stN[s] = (stN[s] || 0) + 1; });
    var tot = r2(inY.reduce(function(s, x){ return s + annNum(x.data.carry_days != null && x.data.carry_days !== "" ? x.data.carry_days : x.data.remain); }, 0)), base = inY.map(function(x){ return x.data.base_date; }).filter(Boolean).sort().pop();
    host.innerHTML = nav + '<div class="hint" style="font-size:12.5px;margin:-4px 0 12px">연말 잔여 연차를 다음 해로 이월하는 대상자와 처리 상태(확인 대기 → 서약 완료 → 이월 완료)입니다. 상태는 표에서 바로 바꿀 수 있고, 행을 누르면 나머지 항목을 고칠 수 있습니다.</div>' +
      '<div class="rec-tools"><select id="cY">' + (years.length ? annOpt(years.map(function(y){ return [y, y + "년 잔여 → " + (+y + 1) + "년 이월"]; }), f.y) : '<option value="">연도 없음</option>') + '</select><select id="cSt">' + annOpt(CARRY_ST, f.st, "전체 상태") + '</select><input type="search" id="cQ" placeholder="이름·팀·상위직책자 검색" value="' + esc(f.q) + '">' +
        '<span class="grow"></span><button class="btn sm" id="cXls">⬇ 엑셀 다운로드</button>' + (w ? '<button class="btn sm" id="cUp">⬆ 엑셀 올리기</button><button class="btn sm primary" id="cAdd">+ 추가</button>' : '') + '</div>' +
      (all.length ? '<div class="kpis" style="grid-template-columns:repeat(4,minmax(0,1fr));margin:10px 0 12px">' + [["이월 대상", inY.length + "<small>명</small>", base ? "기준일 " + base : ""], ["이월 일수 합계", tot + "<small>일</small>", ""], ["서약·이월 완료", ((stN["서약 완료"] || 0) + (stN["이월 완료"] || 0)) + "<small>명</small>", "이월 완료 " + (stN["이월 완료"] || 0) + "명"], ["확인 대기", (stN["확인 대기"] || 0) + "<small>명</small>", ""]].map(function(k){ return '<div class="kpi"><div class="k">' + k[0] + '</div><div class="v">' + k[1] + '</div><div class="s">' + k[2] + '</div></div>'; }).join("") + '</div>' : '') +
      '<div class="tbl-box"><table class="rec compact"><thead><tr><th>사업부</th><th>팀</th><th>이름</th><th>직책</th><th>입사일</th><th>발생</th><th>사용</th><th>잔여</th><th>이월 일수</th><th>사용률</th><th>상위직책자</th><th>본부장 확인</th><th>이월서약서</th><th>상태</th><th>비고</th></tr></thead><tbody>' +
      (list.length ? list.map(function(x){ var d = x.data; return '<tr class="clk" data-cid="' + x.id + '" tabindex="0"><td>' + esc(d.org) + '</td><td>' + esc(d.team) + '</td><td><b>' + esc(d.target) + '</b></td><td>' + esc(d.position) + '</td><td>' + esc(d.join) + '</td><td>' + esc(d.gen) + '</td><td>' + esc(d.used) + '</td><td>' + esc(d.remain) + '</td><td><b>' + esc(d.carry_days == null ? "" : d.carry_days) + '</b></td><td>' + (d.rate == null || d.rate === "" ? "" : esc(d.rate) + "%") + '</td><td>' + esc(d.boss) + '</td><td>' + esc(d.head_ok) + '</td><td>' + annYN(d.pledge) + '</td>' +
        '<td>' + (w ? '<select data-cst="' + x.id + '" onclick="event.stopPropagation()">' + annOpt(CARRY_ST, d.status || "확인 대기") + '</select>' : esc(d.status || "확인 대기")) + '</td><td style="max-width:240px">' + esc(d.note) + '</td></tr>'; }).join("")
        : '<tr><td colspan="15" class="hint" style="padding:18px">' + (all.length ? "해당하는 기록이 없습니다." : "아직 이월 현황이 없습니다. 「⬆ 엑셀 올리기」로 이월대상자 시트를 올려 주세요.") + '</td></tr>') + '</tbody></table></div>';
    function re(){ drawCarry(c, nav); }
    $("#cY").onchange = function(e){ f.y = e.target.value; re(); }; $("#cSt").onchange = function(e){ f.st = e.target.value; re(); }; $("#cQ").addEventListener("change", function(e){ f.q = e.target.value; re(); });
    $all("select[data-cst]", host).forEach(function(s){ s.onchange = async function(){ var x = all.filter(function(y){ return y.id === s.dataset.cst; })[0], nd = Object.assign({}, x.data, { status: s.value }), b4 = x.data;
      var r = await sb.from("portal_records").update({ data: nd, updated_by: me.email, updated_at: new Date().toISOString() }).eq("id", x.id).select("*"); if (r.error || !r.data || !r.data.length){ alert("저장하지 못했습니다: " + errMsg(r)); re(); return; }
      Object.assign(x, r.data[0]); logChange("leave.annual", "edit", "연차 이월 현황 · " + nd.target + " · " + s.value, b4, nd); toast(nd.target + " · " + s.value); re(); }; });
    $all("tr[data-cid]", host).forEach(function(tr){ tr.onclick = function(){ if (!w) return; openRecord(c, "carry", all.filter(function(x){ return x.id === tr.dataset.cid; })[0], re); }; });
    if ($("#cAdd")) $("#cAdd").onclick = function(){ openRecord(c, "carry", null, re, { year: +f.y || new Date().getFullYear() - 1, status: "확인 대기" }); };
    if ($("#cUp")) $("#cUp").onclick = function(){ annImport("carry", re); };
    $("#cXls").onclick = function(){ if (!window.XLSX){ alert("엑셀 도구를 불러오지 못했습니다."); return; }
      var cols = REC_DEF.carry.fields.filter(function(k){ return k[0] !== "hq" && k[0] !== "office"; });
      var ws = XLSX.utils.aoa_to_sheet([cols.map(function(k){ return k[1]; })].concat(list.map(function(x){ return cols.map(function(k){ var v = x.data[k[0]]; return v == null ? "" : v; }); })));
      var wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "연차 이월"); XLSX.writeFile(wb, "연차이월현황_" + f.y + "_" + todayStr() + ".xlsx"); };
  }

  /* ---------- 이번 달 정산: 인원 현황 퇴직자 자동 계산 → 확정 → 메일 ---------- */
  var monthYm = null;
  function settleMonthRows(ym){
    var recs = annRecs("settle").filter(function(x){ return String(x.data.retire || "").slice(0, 7) === ym; }), out = [], usedRec = {};
    var nk = function(s){ return String(s || "").replace(/\s/g, ""); };
    staffRecs().filter(function(s){ return String(s.data.last_day || "").slice(0, 7) === ym && (s.data.inactive || s.data.status === "퇴직" || s.data.last_day); }).forEach(function(s){
      var sd = s.data, x = recs.filter(function(r){ return !usedRec[r.id] && ((sd.emp_id && r.data.emp_id === sd.emp_id) || nk(r.data.target) === nk(sd.target)); })[0];
      if (x) usedRec[x.id] = 1; out.push({ s: s, x: x }); });
    recs.forEach(function(r){ if (!usedRec[r.id]) out.push({ s: null, x: r }); });
    return out.sort(function(a, b){ var ra = a.x ? a.x.data.retire : a.s.data.last_day, rb = b.x ? b.x.data.retire : b.s.data.last_day; return String(ra).localeCompare(String(rb)); });
  }
  function settleUnconfirmed(ym){ return settleMonthRows(ym).filter(function(o){ return !o.x || !o.x.data.confirmed; }); }
  async function drawSettleMonth(c, nav){
    var host = $("#cm"), w = can("leave.annual", "write"), ym = monthYm || todayStr().slice(0, 7);
    host.innerHTML = nav + '<p class="hint">인원 현황을 불러오는 중…</p>'; await loadStaff(); if (!$("#cm")) return;
    var sd = settleSendDate(ym), rows = settleMonthRows(ym), conf = rows.filter(function(o){ return o.x && o.x.data.confirmed; }), months = [];
    for (var i = -3; i <= 2; i++){ var dm = new Date(+todayStr().slice(0, 4), +todayStr().slice(5, 7) - 1 + i, 1); months.push(ymd(dm).slice(0, 7)); }
    function inp(k, v, dis){ return '<input type="number" step="0.25" data-k="' + k + '" value="' + esc(v == null ? "" : v) + '" style="width:70px"' + (dis ? " disabled" : "") + '>'; }
    host.innerHTML = nav + '<div class="hint" style="font-size:12.5px;margin:-4px 0 12px">인원 현황에 마지막 근로일이 이 달로 들어온 퇴직자를 자동으로 불러와 정산을 계산합니다. 사용 연차·이월·잔여 보상휴가를 넣고 <b>[저장·계산]</b> → 확인 후 <b>[확정]</b>을 누르세요. <b>확정한 사람만</b> ' + md(sd.send) + '(급여일 ' + md(sd.pay) + '의 영업일 5일 전) 정산 메일에 들어갑니다. 확정하면 수정이 잠기고, 고치려면 [확정 취소]를 누릅니다.</div>' +
      '<div class="rec-tools"><select id="smM">' + annOpt(months.map(function(m2){ return [m2, m2.replace("-", "년 ") + "월 퇴직"]; }), ym) + '</select><span class="grow"></span>' + (conf.length ? '<button class="btn sm primary" id="smMail">확정 ' + conf.length + '명 메일 보내기 ›</button>' : '') + '</div>' +
      '<div class="kpis" style="grid-template-columns:repeat(4,minmax(0,1fr));margin:10px 0 12px">' + [["이 달 퇴직자", rows.length + "<small>명</small>", "인원 현황 + 정산 기록"], ["확정", conf.length + "<small>명</small>", conf.length ? "지급 " + r2(conf.reduce(function(s, o){ return s + annNum((o.x.data.result || {}).final); }, 0)) + "일" : ""], ["미확정", (rows.length - conf.length) + "<small>명</small>", rows.length - conf.length ? "메일에 안 들어감" : "모두 확정"], ["메일 발송 예정", md(sd.send), "급여일 " + md(sd.pay)]].map(function(k){ return '<div class="kpi"><div class="k">' + k[0] + '</div><div class="v"' + (k[0] === "메일 발송 예정" ? ' style="font-size:22px"' : '') + '>' + k[1] + '</div><div class="s">' + k[2] + '</div></div>'; }).join("") + '</div>' +
      '<div class="tbl-box"><table class="rec compact"><thead><tr><th>퇴사일</th><th>이름</th><th>소속</th><th>입사일</th><th>입사일 기준</th><th>회계연도 기준</th><th>퇴직연도 발생</th><th>사용 연차</th><th>이월·기타</th><th>잔여 보상휴가</th><th>연차 정산</th><th>보상휴가</th><th>최종 지급</th><th>상태</th><th></th></tr></thead><tbody>' +
      (rows.length ? rows.map(function(o, i){ var d = o.x ? o.x.data : {}, s = o.s ? o.s.data : {}, R = d.result || null, cf = !!d.confirmed, nm = d.target || s.target, jn = d.join || s.join, rt = d.retire || s.last_day, pre = !R && jn && rt;
        if (pre){ R = annualCalc({ join: jn, retire: rt }); if (R) R.pre = true; else pre = false; }
        var annPart = R ? r2(annNum(R.final) - annNum(R.comp)) : null;
        var st = cf ? '<span class="badge good" title="' + esc(d.confirmed.by + " · " + d.confirmed.at) + '">확정</span>' + (d.mail && d.mail.month === ym ? ' ' + mailBadge(d) : '') : pre ? '<span class="badge neutral" title="사용 연차 0일로 미리 계산한 값입니다. 사용 연차·보상휴가를 넣고 저장하세요.">저장 전</span>' : R ? '<span class="badge warn">확정 전</span>' : '<span class="badge neutral">계산 전</span>';
        return '<tr data-i="' + i + '"><td>' + esc(rt) + '</td><td><b>' + esc(nm) + '</b>' + (!o.s ? ' <span class="hint" title="인원 현황에 이 달 퇴직으로 없는 정산 기록">(수기)</span>' : '') + '</td><td>' + esc([d.org || s.org, d.team || s.team].filter(Boolean).join(" ")) + '</td><td>' + esc(jn) + '</td>' +
          '<td>' + (R ? R.hTotal + '일' : '') + '</td><td>' + (R ? R.fTotal + '일' : '') + '</td><td>' + (R ? r2(annNum(R.curF) + annNum(R.curM)) + '일' : '') + '</td>' +
          '<td>' + inp("used", d.used, cf || !w) + '</td><td>' + inp("carry", d.carry, cf || !w) + '</td><td>' + inp("comp", d.comp, cf || !w) + (d.comp_source === "daou" ? '<small class="hint" style="display:block;font-size:11px">다우오피스</small>' : '') + '</td>' +
          '<td>' + (R ? annPart + '일' : '') + '</td><td>' + (R ? annNum(R.comp) + '일' : '') + '</td><td><b' + (R && +R.final < 0 ? ' style="color:var(--danger-700)"' : pre ? ' class="hint" title="사용 연차 입력 전"' : '') + '>' + (R ? R.final + '일' : '') + '</b></td><td>' + st + '</td>' +
          '<td style="white-space:nowrap">' + (w ? (cf ? '<button class="btn sm ghost" data-act="unconf">확정 취소</button>' : '<button class="btn sm" data-act="save">저장·계산</button>' + (R && !pre ? ' <button class="btn sm primary" data-act="conf">확정</button>' : '')) : '') + (o.x ? ' <button class="btn sm ghost" data-act="open" title="계산 내역·출근율 제외 기간 등 상세">상세</button>' : '') + '</td></tr>'; }).join("")
        : '<tr><td colspan="15" class="hint" style="padding:18px">이 달 퇴직자가 없습니다. 인원 현황에 마지막 근로일이 들어오면 여기에 자동으로 나타납니다. 수기로 추가하려면 「＋ 정산 추가(계산)」를 쓰세요.</td></tr>') + '</tbody></table></div>' +
      '<p class="hint" style="font-size:12px;margin-top:8px">연차 정산 = 입사일·회계연도 차이 + 퇴직연도 발생 − 사용 + 이월·기타. 보상휴가는 따로 보여 주고 최종 지급에 더합니다. 무급휴직·결근 기간이나 회계연도 시작 월이 다른 경우는 [상세]에서 넣으세요.</p>';
    $("#smM").onchange = function(e){ monthYm = e.target.value; drawSettleMonth(c, nav); };
    if ($("#smMail")) $("#smMail").onclick = function(){ mailMonth = ym; location.hash = "#/automail/settle"; };
    $all("tr[data-i] [data-act]", host).forEach(function(b){ b.onclick = async function(){ var tr = b.closest("tr"), o = rows[+tr.dataset.i], act = b.dataset.act;
      if (act === "open"){ annEditId = o.x.id; location.hash = "#/c/leave/annual/calc"; return; }
      var x = o.x, d = x ? Object.assign({}, x.data) : { list: "settle", fy_month: 1, comp_source: "manual" }, s = o.s ? o.s.data : {}, now = new Date().toISOString(), b4 = x ? x.data : {};
      if (act === "save"){
        ["target", "emp_id", "org", "team", "join"].forEach(function(k){ if (d[k] == null || d[k] === "") { var v = k === "join" ? s.join : s[k]; if (v) d[k] = v; } }); if (!d.retire && s.last_day) d.retire = s.last_day;
        if (!d.join || !d.retire){ alert("입사일 또는 퇴사일이 없습니다. 인원 현황을 확인하거나 [상세]에서 넣으세요."); return; }
        $all("input[data-k]", tr).forEach(function(el){ var v = el.value.trim(); d[el.dataset.k] = v === "" ? "" : +v; });
        var R = annualCalc({ join: d.join, retire: d.retire, fyMonth: d.fy_month, used: d.used, carry: d.carry, comp: d.comp, firstYearUsed: d.first_year_used, unpaid: d.unpaid, absent: d.absent });
        if (!R){ alert("계산할 수 없습니다. 입사일·퇴사일을 확인하세요."); return; }
        d.result = { era: R.era, mon: R.mon, hTotal: R.hTotal, fTotal: R.fTotal, diff: R.diff, diffPay: R.diffPay, curF: R.curF, curM: R.curM, used: R.used, carry: R.carry, comp: R.comp, final: R.final, fyStart: R.fyStart, events: R.events, notes: R.notes, at: todayStr() };
      } else if (act === "conf"){
        if (d.comp === "" || d.comp == null){ if (!confirm(d.target + " 님 잔여 보상휴가가 비어 있습니다. 보상휴가 0일로 확정할까요?")) return; d.comp = 0; var R2 = annualCalc({ join: d.join, retire: d.retire, fyMonth: d.fy_month, used: d.used, carry: d.carry, comp: 0, firstYearUsed: d.first_year_used, unpaid: d.unpaid, absent: d.absent }); if (R2) d.result = Object.assign({}, d.result, { comp: 0, final: R2.final }); }
        if (!confirm(d.target + " 님 정산을 확정할까요?\n최종 지급 " + (d.result || {}).final + "일 (연차 " + r2(annNum((d.result || {}).final) - annNum(d.comp)) + "일 + 보상휴가 " + annNum(d.comp) + "일)\n\n확정하면 수정이 잠기고 이 달 정산 메일에 들어갑니다.")) return;
        d.confirmed = { at: now.slice(0, 16).replace("T", " "), by: me.name || me.email };
      } else if (act === "unconf"){
        if (!confirm(d.target + " 님 확정을 취소할까요?" + (d.mail && d.mail.status === "발송 완료" ? "\n이미 정산 메일이 발송된 사람입니다. 고친 뒤 다시 확정하면 [추가] 메일로 다시 보낼 수 있습니다." : ""))) return;
        delete d.confirmed; if (d.mail && d.mail.status === "발송 완료") d.mail = Object.assign({}, d.mail, { status: "실패", error: "확정 취소(재발송 필요)" });
      }
      var r = x ? await sb.from("portal_records").update({ data: d, updated_by: me.email, updated_at: now }).eq("id", x.id).select("*") : await sb.from("portal_records").insert({ cat: "leave", menu: "annual", data: d, updated_by: me.email }).select("*");
      if (r.error || !r.data || !r.data.length){ alert("저장하지 못했습니다: " + errMsg(r)); return; }
      if (x) Object.assign(x, r.data[0]); else S.recs["leave.annual"].push(r.data[0]);
      logChange("leave.annual", x ? "edit" : "add", "퇴직자 연차 정산 · " + d.target + (act === "conf" ? " · 확정" : act === "unconf" ? " · 확정 취소" : ""), b4, d);
      toast(act === "conf" ? "확정했습니다." : act === "unconf" ? "확정을 취소했습니다." : "저장했습니다."); drawSettleMonth(c, nav); }; });
  }
  async function settleHomeAlert(){
    if (!can("leave.annual", "read")) return;
    var ym = todayStr().slice(0, 7), sd = settleSendDate(ym), t = todayStr(); if (t >= sd.pay) return;
    var n = 0, d0 = t; while (d0 < sd.send){ d0 = addDay(d0, 1); if (isBizDay(d0)) n++; } if (n > 3) return;
    try { await loadRecs("leave", "annual"); await loadStaff(); } catch(e){ return; }
    var un = settleUnconfirmed(ym); if (!un.length || $("#stAlert")) return;
    var hero = $(".home-hero"); if (!hero) return;
    hero.insertAdjacentHTML("afterend", '<a id="stAlert" class="banner warn" style="display:block;margin:10px 0 0;text-decoration:none" href="#/c/leave/annual/month">🧾 ' + (ym.slice(5, 7) * 1) + '월 퇴직자 연차 정산 <b>미확정 ' + un.length + '명</b> — 정산 메일은 ' + md(sd.send) + '에 확정된 사람만 나갑니다. 확정하러 가기 ›</a>');
  }
  function setRow(x){ var d = x.data || {}, R = d.result || {}; return { x: x, d: d, R: R }; }
  function drawSettleList(c, nav){
    var host = $("#cm"), all = annRecs("settle").map(setRow), f = setF, w = can("leave.annual", "write");
    var years = ovUniq(all.map(function(o){ return String(o.d.retire || "").slice(0, 4); })).reverse(), orgs = ovUniq(all.map(function(o){ return o.d.org || ""; }));
    var list = all.filter(function(o){ var d = o.d; return (!f.y || String(d.retire || "").slice(0, 4) === f.y) && (!f.m || String(d.retire || "").slice(5, 7) === f.m) && (!f.org || d.org === f.org) && (!f.q || [d.target, d.team, d.org, d.note].join(" ").indexOf(f.q) >= 0); })
      .sort(function(a, b){ return String(b.d.retire || "").localeCompare(String(a.d.retire || "")); });
    var byM = {}; list.forEach(function(o){ var k = String(o.d.retire || "").slice(0, 7); var v = byM[k] = byM[k] || { n: 0, pay: 0, comp: 0 }; v.n++; v.pay = r2(v.pay + (+o.R.final || 0)); v.comp = r2(v.comp + (+o.d.comp || 0)); });
    var ym = todayStr().slice(0, 7), sd = settleSendDate(ym), thisM = all.filter(function(o){ return String(o.d.retire || "").slice(0, 7) === ym; });
    host.innerHTML = nav + '<div class="hint" style="font-size:12.5px;margin:-4px 0 12px">퇴직자별 연차 정산(회계연도 기준 vs 입사일 기준) 누적 기록입니다. 행을 누르면 계산 내역을 보고 다시 계산·수정할 수 있습니다. 이번 달 퇴직자 내역은 <b>' + md(sd.send) + '</b>(급여일 ' + md(sd.pay) + '의 영업일 5일 전)에 「정산 메일 설정」의 주소로 발송됩니다.</div>' +
      '<div class="kpis" style="grid-template-columns:repeat(4,minmax(0,1fr));margin-bottom:12px">' + [["정산 건수", list.length + "<small>건</small>", "필터 결과"], ["지급 일수 합계", r2(list.reduce(function(s, o){ return s + (+o.R.final || 0); }, 0)) + "<small>일</small>", "보상휴가 포함"], ["이번 달 퇴직", thisM.length + "<small>명</small>", ym], ["보상휴가 미입력", list.filter(function(o){ return o.d.comp === "" || o.d.comp == null; }).length + "<small>건</small>", "수기 입력 필요"]].map(function(k){ return '<div class="kpi"><div class="k">' + k[0] + '</div><div class="v">' + k[1] + '</div><div class="s">' + k[2] + '</div></div>'; }).join("") + '</div>' +
      '<div class="rec-tools"><select id="sY"><option value="">전체 연도</option>' + years.map(function(y){ return '<option' + (y === f.y ? " selected" : "") + '>' + y + '</option>'; }).join("") + '</select><select id="sM"><option value="">전체 월</option>' + ["01","02","03","04","05","06","07","08","09","10","11","12"].map(function(m){ return '<option value="' + m + '"' + (m === f.m ? " selected" : "") + '>' + (+m) + '월</option>'; }).join("") + '</select>' +
        '<select id="sOrg"><option value="">전체 사업부</option>' + orgs.map(function(o){ return '<option' + (o === f.org ? " selected" : "") + '>' + esc(o) + '</option>'; }).join("") + '</select><input type="search" id="sQ" placeholder="이름·팀 검색" value="' + esc(f.q) + '"><span class="grow"></span><button class="btn sm" id="sXls">⬇ 엑셀 다운로드</button>' + (w ? '<a class="btn sm primary" href="#/c/leave/annual/calc">+ 정산 추가</a>' : '') + '</div>' +
      (Object.keys(byM).length > 1 ? '<div class="hint" style="font-size:12px;margin:0 0 8px">' + Object.keys(byM).sort().reverse().slice(0, 12).map(function(k){ return '<span class="chip" style="margin:0 6px 4px 0;display:inline-block;padding:3px 9px;border:1px solid var(--line);border-radius:100px">' + k + ' · ' + byM[k].n + '명 · ' + byM[k].pay + '일</span>'; }).join("") + '</div>' : '') +
      '<div class="tbl-box"><table class="rec compact"><thead><tr><th>퇴사일</th><th>이름</th><th>사업부</th><th>팀</th><th>입사일</th><th>입사일 기준</th><th>회계연도 기준</th><th>차이</th><th>퇴직연도 잔여</th><th>보상휴가</th><th>최종 지급</th><th>정산 메일</th><th>비고</th></tr></thead><tbody>' +
      (list.length ? list.map(function(o){ var d = o.d, R = o.R; return '<tr class="clk" data-sid="' + o.x.id + '" tabindex="0"><td>' + esc(d.retire) + '</td><td><b>' + esc(d.target) + '</b></td><td>' + esc(d.org) + '</td><td>' + esc(d.team) + '</td><td>' + esc(d.join) + '</td><td>' + esc(R.hTotal) + '일</td><td>' + esc(R.fTotal) + '일</td><td>' + (R.diffPay ? '<b style="color:var(--accent-700)">+' + R.diffPay + '</b>' : '0') + '</td><td>' + esc(r2((+R.curF || 0) + (+R.curM || 0) - (+R.used || 0))) + '일</td>' +
        '<td>' + (d.comp === "" || d.comp == null ? '<span class="badge warn">미입력</span>' : esc(d.comp) + '일 <span class="hint" style="font-size:11px">' + (d.comp_source === "daou" ? "다우오피스" : "수기") + '</span>') + '</td><td><b' + (+R.final < 0 ? ' style="color:var(--danger-700)"' : '') + '>' + esc(R.final) + '일</b></td><td>' + mailBadge(d) + '</td><td style="max-width:220px">' + esc(d.note) + '</td></tr>'; }).join("")
        : '<tr><td colspan="13" class="hint" style="padding:18px">정산 기록이 없습니다. 「＋ 정산 추가」에서 계산 후 저장하세요.</td></tr>') + '</tbody></table></div>';
    function re(){ drawSettleList(c, nav); }
    $("#sY").onchange = function(e){ f.y = e.target.value; re(); }; $("#sM").onchange = function(e){ f.m = e.target.value; re(); }; $("#sOrg").onchange = function(e){ f.org = e.target.value; re(); };
    $("#sQ").addEventListener("change", function(e){ f.q = e.target.value; re(); });
    $all("tr[data-sid]", host).forEach(function(tr){ tr.onclick = function(){ annEditId = tr.dataset.sid; location.hash = "#/c/leave/annual/calc"; }; });
    $("#sXls").onclick = function(){ if (!window.XLSX){ alert("엑셀 도구를 불러오지 못했습니다."); return; }
      var head = ["퇴사일", "이름", "사번", "사업부", "팀", "입사일", "법 적용", "1년 미만 월차", "입사일 기준 누계", "회계연도 기준 누계", "차이(입사−회계)", "지급 대상 차이", "퇴직연도 회계연도 발생", "미소멸 월차", "퇴직연도 사용", "이월·기타", "미사용 보상휴가", "보상휴가 입력 방식", "최종 지급 일수", "비고"];
      var rows = list.map(function(o){ var d = o.d, R = o.R; return [d.retire, d.target, d.emp_id || "", d.org, d.team, d.join, R.era === "2018" ? "2018.5.29 이후" : R.era === "2003" ? "2003 개정~2018.5.28" : "2003 개정 전", R.mon, R.hTotal, R.fTotal, R.diff, R.diffPay, R.curF, R.curM, R.used, R.carry, d.comp === "" || d.comp == null ? "" : +d.comp, d.comp_source === "daou" ? "다우오피스" : "수기", R.final, d.note || ""]; });
      var wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([head].concat(rows)), "퇴직자 연차 정산");
      var ev = [["이름", "퇴사일", "기준", "발생일", "구분", "일수", "근거"]]; list.forEach(function(o){ (o.R.events || []).forEach(function(e){ ev.push([o.d.target, o.d.retire, e.b === "h" ? "입사일" : e.b === "f" ? "회계연도" : "공통(월차)", e.date, e.label, e.days, e.note || ""]); }); });
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(ev), "연도별 발생 내역"); XLSX.writeFile(wb, "퇴직자연차정산_" + todayStr() + ".xlsx"); };
  }
  var annEditId = null, mailMonth = null;
  function periodRows(list, kind){ return (list && list.length ? list : []).map(function(p, i){ return '<div class="per-row" data-k="' + kind + '"><input type="date" value="' + esc(p.start || "") + '" data-ps> ~ <input type="date" value="' + esc(p.end || "") + '" data-pe><button type="button" class="btn sm ghost" data-prm>삭제</button></div>'; }).join(""); }
  function drawSettleCalc(c, nav){
    var host = $("#cm"), w = can("leave.annual", "write"), x = annEditId ? annRecs("settle").filter(function(y){ return y.id === annEditId; })[0] : null, d = x ? Object.assign({}, x.data) : { fy_month: 1, comp_source: "manual" };
    annEditId = null;
    function fld(k, label, type, extra){ return '<label>' + label + '<input name="' + k + '" type="' + type + '"' + (type === "number" ? ' step="0.25"' : '') + ' value="' + esc(d[k] == null ? "" : d[k]) + '"' + (extra || "") + '></label>'; }
    host.innerHTML = nav + '<div class="hint" style="font-size:12.5px;margin:-4px 0 12px">입사일과 퇴사일(마지막 근무일)을 넣으면 <b>입사일 기준</b>과 <b>회계연도 기준</b> 발생 연차를 연도별로 비교하고, 두 기준의 차이와 퇴직연도 잔여 · 미사용 보상휴가를 더해 최종 지급 일수를 계산합니다. 2003년 개정 전 구법, 2018.5.29 개정 전·후 규정을 입사 시기에 따라 자동으로 적용합니다.</div>' +
      (x ? '<div class="banner" style="margin-bottom:10px">' + esc(d.target) + ' 님 정산 기록을 수정합니다. <a href="#/c/leave/annual/settle">목록으로</a></div>' : '') +
      '<div class="settle-grid"><form class="f" id="stF"><div class="full ep-h2">대상자</div>' + fld("target", "이름 *", "text") + fld("emp_id", "사번(선택)", "text") + fld("org", "사업부", "text") + fld("team", "팀", "text") +
        '<div class="full ep-h2">기간</div>' + fld("join", "입사일 *", "date") + fld("retire", "퇴사일(마지막 근무일) *", "date") +
        '<label>회계연도 시작 월<select name="fy_month">' + [1,2,3,4,5,6,7,8,9,10,11,12].map(function(m){ return '<option value="' + m + '"' + (+d.fy_month === m ? " selected" : "") + '>' + m + '월 1일</option>'; }).join("") + '</select></label>' +
        '<div class="full ep-h2">사용 · 보상휴가</div>' + fld("used", "퇴직 시점 사용 연차(일)", "number", ' title="퇴직일이 속한 회계연도 발생분과 아직 소멸 안 된 1년 미만 월차 중 사용한 일수"') + fld("carry", "이월·기타 미사용 연차(일)", "number") +
        '<label>미사용 보상휴가(일)<input name="comp" type="number" step="0.25" value="' + esc(d.comp == null ? "" : d.comp) + '" placeholder="수기 입력"><small class="hint">입력 방식: ' + (d.comp_source === "daou" ? "다우오피스" : "수기") + ' · 다우오피스 연동 예정</small></label>' +
        fld("first_year_used", "1년 미만 기간 사용(2018.5.28 전 1년 도래자만)", "number", ' placeholder="비우면 발생 월차 전부 사용으로 봄"') +
        '<div class="full ep-h2">무급휴직 등 출근율 제외 기간 <small class="hint">(개인 사유 무급휴직·질병휴직 등. 육아휴직·출산휴가·산재는 출근으로 보므로 넣지 않습니다)</small></div><div class="full" id="perU">' + periodRows(d.unpaid, "u") + '</div><div class="full"><button type="button" class="btn sm" data-padd="u">+ 기간 추가</button></div>' +
        '<div class="full ep-h2">결근 기간</div><div class="full" id="perA">' + periodRows(d.absent, "a") + '</div><div class="full"><button type="button" class="btn sm" data-padd="a">+ 기간 추가</button></div>' +
        '<label class="full">비고<textarea name="note" rows="2">' + esc(d.note || "") + '</textarea></label>' +
        '<div class="form-actions full">' + (x && can("leave.annual", "edit") ? '<button type="button" class="btn danger" id="stDel" style="margin-right:auto">삭제</button>' : '') + '<button type="button" class="btn" id="stRun">계산하기</button>' + (w ? '<button type="submit" class="btn primary">' + (x ? "수정 저장" : "정산 저장") + '</button>' : '') + '</div></form>' +
      '<div id="stOut" class="settle-out"><p class="hint">입사일과 퇴사일을 넣고 「계산하기」를 누르세요.</p></div></div>';
    var F = $("#stF");
    loadStaff().then(function(){ var ti = $('[name="target"]', F); if (!ti || !staffRecs().length) return; ti.setAttribute("list", "stDL"); ti.setAttribute("autocomplete", "off"); ti.insertAdjacentHTML("afterend", staffDatalist("stDL", true) + '<small class="hint" id="stWho"></small>');
      ti.addEventListener("change", function(){ var s2 = staffFind(ti.value), o = $("#stWho", F); if (!s2){ o.textContent = ti.value.trim() ? "재직자 현황에 없는 이름 · 저장하면 재직자 현황에 퇴사자로 추가됩니다" : ""; return; } var sd = s2.data;
        [["emp_id", sd.emp_id], ["org", sd.org], ["team", sd.team], ["join", sd.join]].concat(sd.inactive && sd.last_day ? [["retire", sd.last_day]] : []).forEach(function(p){ var el = $('[name="' + p[0] + '"]', F); if (el && p[1]) el.value = p[1]; });
        o.textContent = "👥 재직자 현황: " + staffLabel(s2).replace(sd.target + " · ", "") + (sd.group_date ? " · 그룹사 전적일 " + sd.group_date + "(참고, 계산은 입사일 기준)" : ""); }); });
    function per(kind){ return $all('.per-row[data-k="' + kind + '"]', F).map(function(r){ return { start: $("[data-ps]", r).value, end: $("[data-pe]", r).value }; }).filter(function(p){ return p.start && p.end && p.start <= p.end; }); }
    function read(){ var fd = new FormData(F), o = {}; ["target", "emp_id", "org", "team", "join", "retire", "note"].forEach(function(k){ var v = String(fd.get(k) || "").trim(); if (v) o[k] = v; });
      ["used", "carry", "comp", "first_year_used"].forEach(function(k){ var v = String(fd.get(k) || "").trim(); o[k] = v === "" ? "" : +v; }); o.fy_month = +fd.get("fy_month") || 1; o.unpaid = per("u"); o.absent = per("a"); return o; }
    function wireP(){ $all("[data-prm]", F).forEach(function(b){ b.onclick = function(){ b.parentNode.remove(); }; }); }
    $all("[data-padd]", F).forEach(function(b){ b.onclick = function(){ var k = b.dataset.padd, box = $(k === "u" ? "#perU" : "#perA", F); box.insertAdjacentHTML("beforeend", periodRows([{}], k)); wireP(); }; }); wireP();
    var last = null;
    function run(){ var o = read(); if (!o.join || !o.retire){ alert("입사일과 퇴사일을 넣으세요."); return null; } if (o.retire < o.join){ alert("퇴사일이 입사일보다 빠릅니다."); return null; }
      var R = annualCalc({ join: o.join, retire: o.retire, fyMonth: o.fy_month, used: o.used, carry: o.carry, comp: o.comp, firstYearUsed: o.first_year_used, unpaid: o.unpaid, absent: o.absent });
      last = { o: o, R: R }; $("#stOut").innerHTML = settleHtml(o, R); return last; }
    $("#stRun").onclick = run;
    if (x && d.join && d.retire) run();
    if ($("#stDel")) $("#stDel").onclick = async function(){ if (!confirm(d.target + " 님 정산 기록을 삭제할까요?")) return; var r = await sb.from("portal_records").delete().eq("id", x.id).select("id"); if (r.error || !r.data || !r.data.length){ alert("삭제하지 못했습니다: " + errMsg(r)); return; } S.recs["leave.annual"] = S.recs["leave.annual"].filter(function(y){ return y.id !== x.id; }); location.hash = "#/c/leave/annual/settle"; };
    F.addEventListener("submit", async function(e){ e.preventDefault(); var L = run(); if (!L) return; if (!L.o.target){ alert("이름을 넣으세요."); return; }
      var R = L.R, data = Object.assign({}, x ? x.data : {}, L.o, { list: "settle", comp_source: (x && x.data.comp_source) || "manual",
        result: { era: R.era, mon: R.mon, hTotal: R.hTotal, fTotal: R.fTotal, diff: R.diff, diffPay: R.diffPay, curF: R.curF, curM: R.curM, used: R.used, carry: R.carry, comp: R.comp, final: R.final, fyStart: R.fyStart, events: R.events, notes: R.notes, at: todayStr() } });
      var stB = x ? x.data : {};
      var r = x ? await sb.from("portal_records").update({ data: data, updated_by: me.email, updated_at: new Date().toISOString() }).eq("id", x.id).select("*")
                : await sb.from("portal_records").insert({ cat: "leave", menu: "annual", data: data, updated_by: me.email }).select("*");
      if (r.error || !r.data || !r.data.length){ alert("저장하지 못했습니다: " + errMsg(r)); return; }
      if (x) Object.assign(x, r.data[0]); else S.recs["leave.annual"].push(r.data[0]); logChange("leave.annual", x ? "edit" : "add", "퇴직자 연차 정산 · " + data.target, stB, data);
      try { await syncStaffRetire(data); } catch(e2){ console.warn(e2); }
      toast("저장했습니다." + (can("home.staff", "write") ? " 재직자 현황에도 퇴사(" + data.retire + ")로 반영했습니다." : "")); location.hash = "#/c/leave/annual/settle"; });
  }
  function settleHtml(o, R){
    if (!R) return '<p class="hint">계산할 수 없습니다.</p>';
    var era = R.era === "2018" ? "2018.5.29 이후 규정" : R.era === "2003" ? "2003 개정 ~ 2018.5.28 규정" : "2003 개정 전 구법 포함";
    var years = {}; R.events.forEach(function(e){ var y = e.date.slice(0, 4), v = years[y] = years[y] || { h: 0, f: 0, m: 0 }; if (e.b === "m") v.m = r2(v.m + e.days); else if (e.b === "h") v.h = r2(v.h + e.days); else v.f = r2(v.f + e.days); });
    var ys = Object.keys(years).sort();
    function evT(b){ var l = R.events.filter(function(e){ return e.b === b; }); return l.length ? '<table class="rec compact" style="min-width:0"><thead><tr><th>발생일</th><th>구분</th><th>일수</th><th>근거</th></tr></thead><tbody>' + l.map(function(e){ return '<tr><td>' + e.date + '</td><td>' + esc(e.label) + '</td><td><b>' + e.days + '</b></td><td class="hint" style="font-size:11.5px">' + esc(e.note || "") + '</td></tr>'; }).join("") + '</tbody></table>' : '<p class="hint">해당 없음</p>'; }
    return '<div class="kpis" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div class="kpi"><div class="k">입사일 기준 누계</div><div class="v">' + R.hTotal + '<small>일</small></div><div class="s">1년 미만 월차 ' + R.mon + '일 포함</div></div><div class="kpi"><div class="k">회계연도 기준 누계</div><div class="v">' + R.fTotal + '<small>일</small></div><div class="s">' + (R.diff > 0 ? "입사일 기준이 " + R.diff + "일 많음" : R.diff < 0 ? "회계연도 기준이 " + (-R.diff) + "일 많음(회수 안 함)" : "같음") + '</div></div>' +
      '<div class="kpi" style="border-color:var(--accent-500)"><div class="k">최종 지급 일수</div><div class="v" style="color:' + (R.final < 0 ? "var(--danger-700)" : "var(--accent-700)") + '">' + R.final + '<small>일</small></div><div class="s">' + (R.final < 0 ? "초과 사용(임금 공제 검토)" : "미사용 연차수당 대상") + '</div></div></div>' +
      '<div class="tbl-box" style="margin-top:10px"><table class="rec compact" style="min-width:0"><tbody>' +
        '<tr><td>① 차이(입사일 − 회계연도, 0 미만은 0)</td><td style="text-align:right"><b>' + R.diffPay + '</b>일</td></tr>' +
        '<tr><td>② 퇴직 회계연도(' + R.fyStart + '~) 발생</td><td style="text-align:right">' + R.curF + '일</td></tr>' +
        (R.curM ? '<tr><td>③ 아직 소멸 안 된 1년 미만 월차</td><td style="text-align:right">' + R.curM + '일</td></tr>' : '') +
        '<tr><td>④ 퇴직 시점 사용</td><td style="text-align:right">− ' + R.used + '일</td></tr>' +
        (R.carry ? '<tr><td>⑤ 이월·기타 미사용</td><td style="text-align:right">+ ' + R.carry + '일</td></tr>' : '') +
        '<tr><td>⑥ 미사용 보상휴가' + (o.comp === "" ? ' <span class="badge warn">미입력</span>' : '') + '</td><td style="text-align:right">+ ' + R.comp + '일</td></tr>' +
        '<tr><td><b>최종 = ① + ② + ③ − ④ + ⑤ + ⑥</b></td><td style="text-align:right"><b>' + R.final + '일</b></td></tr></tbody></table></div>' +
      '<div class="note info" style="margin-top:10px"><span class="nt">적용 규정</span>' + esc(era) + '<br>' + R.notes.map(esc).join("<br>") + '<br>입사일 기준 연차는 기념일 당일까지 근로(1년 + 1일)해야 발생합니다(대법원 2021다227100). 회계연도 첫 해는 15일 × 재직일수/365로 비례 부여합니다.<br>퇴직 회계연도 이전에 발생한 연차와 이미 소멸한 1년 미만 월차는 사용·정산이 끝난 것으로 봅니다. 남은 것이 있으면 「이월·기타 미사용 연차」에 넣으세요.</div>' +
      '<h4 style="margin:14px 0 6px;font-size:13px">연도별 비교</h4><div class="tbl-box"><table class="rec compact" style="min-width:0"><thead><tr><th>연도</th><th>1년 미만 월차(공통)</th><th>입사일 기준</th><th>회계연도 기준</th></tr></thead><tbody>' + ys.map(function(y){ var v = years[y]; return '<tr><td>' + y + '</td><td>' + (v.m || "") + '</td><td>' + (v.h || "") + '</td><td>' + (v.f || "") + '</td></tr>'; }).join("") + '</tbody></table></div>' +
      '<details class="res-sec" style="margin-top:10px"><summary><b>입사일 기준 발생 내역</b></summary>' + evT("h") + '</details><details class="res-sec"><summary><b>회계연도 기준 발생 내역</b></summary>' + evT("f") + '</details><details class="res-sec"><summary><b>1년 미만 월차(구법 월차) 내역</b></summary>' + evT("m") + '</details>';
  }
  // 정산 기록별 메일 상태: 어느 메일에 포함됐는지 · 발송됐는지(자동 메일 스크립트가 data.mail에 기록)
  function mailBadge(d){ var m = d.mail, ym = String(d.retire || "").slice(0, 7);
    if (m && m.month === ym){ if (m.status === "발송 완료") return '<span class="badge good" title="' + esc(m.key || "") + '">발송 완료</span><small class="hint" style="display:block;font-size:11px">' + esc(String(m.sent_at || "").slice(0, 10)) + '</small>';
      if (m.status === "실패") return '<span class="badge danger" title="' + esc(m.error || "") + '">실패</span>'; return '<span class="badge warn">발송 대기</span><small class="hint" style="display:block;font-size:11px">' + esc(m.queued || "") + ' 등록</small>'; }
    if (!ym) return ""; if (!d.confirmed) return '<a class="badge warn" href="#/c/leave/annual/month" onclick="event.stopPropagation()" title="이번 달 정산에서 확정해야 메일에 들어갑니다">미확정</a>'; var sd = settleSendDate(ym); if (todayStr() >= sd.pay) return '<span class="badge neutral" title="급여일이 지나 자동 발송 대상이 아닙니다. 메일 설정에서 수동으로 대기열에 넣을 수 있습니다.">미발송</span>';
    return '<span class="hint" style="font-size:11.5px">' + md(sd.send) + ' 예정</span>'; }
  function settleMailBody(ym, rows, extra){ var cfgX = annRecs("config")[0], m = MailCore.settleMail(ym, rows, settleSendDate(ym).pay, cfgX ? cfgX.data : {}, extra); return { subject: m.subject, text: m.text, html: m.html, emailHtml: m.emailHtml }; }
  function drawSettleMail(c, nav){
    var host = $("#cm"), cfgX = annRecs("config")[0], cfg = cfgX ? cfgX.data : { list: "config", enabled: false }, w = can("leave.annual", "write");
    var ym = todayStr().slice(0, 7), sd = settleSendDate(ym), nm2 = ymd(new Date(+ym.slice(0, 4), +ym.slice(5, 7), 1)).slice(0, 7), sd2 = settleSendDate(nm2);
    var canAm = can("att.automail", "read"), amAll = S.recs["att.automail"];
    if (canAm && !amAll){ Promise.all([loadRecs("att", "automail"), loadStaff()]).then(function(){ if ($("#mcF")) drawSettleMail(c, nav); }).catch(function(){}); }
    var people = amAll ? amPeopleAll() : [];
    var toSpec = cfg.rcpt_to || { extra: cfg.to || "" }, ccSpec = cfg.rcpt_cc || { extra: cfg.cc || "" };
    var hist = (amAll || []).filter(function(q){ return q.data.list === "queue" && q.data.kind === "annual-settle"; }).sort(function(a, b){ return String(b.created_at || "").localeCompare(String(a.created_at || "")); });
    function inMail(x, m){ var ml = x.data.mail; return ml && ml.month === m && ml.status !== "실패"; }
    var pm = mailMonth || ym, pend = annRecs("settle").filter(function(x){ return String(x.data.retire || "").slice(0, 7) === pm && !inMail(x, pm) && x.data.confirmed; }), unconfM = annRecs("settle").filter(function(x){ return String(x.data.retire || "").slice(0, 7) === pm && !x.data.confirmed; }).length, sentM = hist.some(function(q){ return q.data.month === pm; });
    var rows = pend;
    var months = ovUniq(annRecs("settle").map(function(x){ return String(x.data.retire || "").slice(0, 7); }).concat([ym])).reverse();
    host.innerHTML = nav + '<div class="hint" style="font-size:12.5px;margin:-4px 0 12px">매월 급여일(25일, 주말·공휴일이면 직전 영업일) 기준 <b>영업일 5일 전</b>에 그달 퇴사자 정산 내역을 아래 받는 사람에게 보냅니다. 받는 사람·참조는 자동 메일 › <b>수신 주소록</b> 명단에서 고르거나 직접 입력합니다. 머리말·맺음말은 자유롭게 고칠 수 있고, 퇴직자별 내역 표는 자동으로 붙습니다.</div>' +
      '<div class="kpis" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-bottom:12px"><div class="kpi"><div class="k">이번 달 발송 예정일</div><div class="v" style="font-size:22px">' + md(sd.send) + '</div><div class="s">급여일 ' + md(sd.pay) + '</div></div><div class="kpi"><div class="k">다음 달 발송 예정일</div><div class="v" style="font-size:22px">' + md(sd2.send) + '</div><div class="s">급여일 ' + md(sd2.pay) + '</div></div><div class="kpi"><div class="k">마지막 대기열 등록</div><div class="v" style="font-size:18px">' + esc(cfg.sent_month || "-") + '</div><div class="s">' + esc(cfg.last_sent || "") + '</div></div></div>' +
      '<div class="settle-mail"><form class="f" id="mcF" onsubmit="return false"><label class="full"><span><input type="checkbox" name="enabled"' + (cfg.enabled ? " checked" : "") + '> 매월 자동 발송 사용</span></label>' +
        '<div class="full ep-h2">받는 사람</div><div class="full">' + rcpHtml("to", toSpec, people, { noSelf: true }) + '</div><div class="full ep-h2">참조(CC)</div><div class="full">' + rcpHtml("cc", ccSpec, people, { noSelf: true }) + '</div>' +
        (canAm ? '' : '<p class="full hint" style="font-size:12px">수신 주소록을 보려면 자동 메일 권한이 필요합니다. 지금은 직접 입력만 할 수 있습니다.</p>') + '</form>' +
        '<div class="ep-h2">머리말 <span class="hint" style="font-weight:500">{대상월} {급여일} {인원} {추가}(추가분이면 「 추가분」)을 쓸 수 있습니다. 아래에 퇴직자별 내역 표가 자동으로 붙습니다.</span></div>' + editorBar(MAIL_BTNS) +
        '<div class="doc"><div id="edBody" contenteditable="true" style="min-height:90px">' + cleanHtml(cfg.head_html || MailCore.SETTLE_HEAD) + '</div></div><textarea id="edHtml" class="ed-html" style="display:none"></textarea>' +
        '<div class="ep-h2">맺음말 <span class="hint" style="font-weight:500">(표 아래, 비워도 됩니다)</span></div><textarea id="mcFoot" rows="3" style="width:100%;padding:8px 10px;border:1px solid var(--line);border-radius:8px;font-family:var(--font-body)">' + esc(MailCore.htmlToText(cfg.foot_html || "")) + '</textarea>' +
        (w ? '<div class="form-actions"><button class="btn primary" id="mcSave">설정 저장</button></div>' : '') + '</div>' +
      '<h4 style="margin:18px 0 6px;font-size:13px">발송 기록</h4>' + (canAm ? (amAll ? (hist.length ? '<div class="tbl-box"><table class="rec compact" style="min-width:0"><thead><tr><th>대상 월</th><th>구분</th><th>등록일</th><th>상태</th><th>발송 시각</th><th>받는 사람</th><th>포함된 퇴직자</th></tr></thead><tbody>' +
        hist.map(function(q){ var d = q.data, st = d.status; return '<tr><td>' + esc(d.month) + '</td><td>' + esc(d.round || "") + '</td><td>' + esc(String(q.created_at || "").slice(0, 10)) + '</td><td><span class="badge ' + (st === "발송 완료" ? "good" : st === "실패" ? "danger" : "warn") + '"' + (d.error ? ' title="' + esc(d.error) + '"' : '') + '>' + esc(st) + '</span>' + (d.error ? '<small class="hint" style="display:block;font-size:11px;max-width:220px">' + esc(d.error) + '</small>' : '') + '</td><td>' + esc(d.sent_at ? String(d.sent_at).replace("T", " ").slice(0, 16) : "") + '</td><td style="font-size:12px">' + esc(d.email) + (d.cc ? '<br><span class="hint">참조 ' + esc(d.cc) + '</span>' : '') + '</td>' +
          '<td style="font-size:12.5px">' + ((d.people || []).length ? (d.people || []).map(function(p){ return esc(p.target) + ' <span class="hint">(' + esc(p.retire) + ' · ' + esc(p.final) + '일)</span>'; }).join("<br>") : '<span class="hint">0명</span>') + '</td></tr>'; }).join("") + '</tbody></table></div>' : '<p class="hint" style="font-size:12.5px">아직 정산 메일 발송 기록이 없습니다.</p>') : '<p class="hint">불러오는 중…</p>') : '<p class="hint" style="font-size:12.5px">발송 기록은 자동 메일 권한이 있어야 볼 수 있습니다. 퇴직자별 상태는 「퇴직자 연차 정산」 목록의 「정산 메일」 열에서 확인하세요.</p>') +
      '<h4 style="margin:18px 0 6px;font-size:13px">아직 메일에 포함되지 않은 퇴직자 <select id="mcM" style="margin-left:6px">' + months.map(function(m){ return '<option' + (m === pm ? " selected" : "") + '>' + m + '</option>'; }).join("") + '</select> <span class="hint">확정 ' + rows.length + '명' + (sentM ? " · 이 달은 이미 발송 기록이 있어 [추가]로 나갑니다" : "") + '</span>' + (unconfM ? ' <a class="badge warn" href="#/c/leave/annual/month">미확정 ' + unconfM + '명 — 확정해야 메일에 들어갑니다</a>' : '') + '</h4>' +
      (w && canAm && can("att.automail", "write") ? '<div style="margin:0 0 8px"><button class="btn sm" id="mcQ">지금 대기열에 넣기</button> <span class="hint" style="font-size:12px">저장된 설정 기준으로 지금 보낼 메일을 대기열에 넣습니다. 다음 자동 실행 또는 GitHub Actions › auto-mail › Run workflow 때 발송됩니다.</span></div>' : '') +
      '<div id="mcRc" style="font-size:12.5px;margin-bottom:6px"></div><div class="am-sub" id="mcS"></div><div class="mail-pv mail-html" id="mcB"></div>';
    var st = wireEditor(host, function(){ pv(); });
    function cur(){ return { head_html: st.getHtml(), foot_html: $("#mcFoot").value.trim() ? $("#mcFoot").value.trim().split(/\n/).map(function(l){ return "<p>" + (esc(l) || "<br>") + "</p>"; }).join("") : "", rcpt_to: rcpRead($('[data-rcp="to"]', host)), rcpt_cc: rcpRead($('[data-rcp="cc"]', host)) }; }
    var tmr = null;
    function pv(){ clearTimeout(tmr); tmr = setTimeout(function(){ var o = cur(), mm = MailCore.settleMail(pm, rows, settleSendDate(pm).pay, o, sentM), to = MailCore.resolve(o.rcpt_to, {}, people), cc = MailCore.resolve(o.rcpt_cc, {}, people);
      $("#mcRc").innerHTML = '<b>받는 사람</b> ' + (rcpSummary(to) || '<span class="badge warn">없음</span>') + (cc.list.length ? '<br><b>참조</b> ' + rcpSummary(cc) : '');
      $("#mcS").textContent = "제목: " + mm.subject; $("#mcB").innerHTML = cleanHtml(mm.html); }, 200); }
    rcpWire($('[data-rcp="to"]', host), people, pv); rcpWire($('[data-rcp="cc"]', host), people, pv); $("#mcFoot").addEventListener("input", pv); pv();
    if ($("#mcM")) $("#mcM").onchange = function(e){ mailMonth = e.target.value; drawSettleMail(c, nav); };
    async function saveCfg(extra){ var o = cur(), data = Object.assign({}, cfg, o, { list: "config", enabled: $("#mcF").enabled.checked }, extra || {}); delete data.to; delete data.cc;
      if (data.enabled && !MailCore.resolve(data.rcpt_to, {}, people).list.length){ alert("받는 사람을 한 명 이상 정하세요."); return null; }
      var r = cfgX ? await sb.from("portal_records").update({ data: data, updated_by: me.email, updated_at: new Date().toISOString() }).eq("id", cfgX.id).select("*") : await sb.from("portal_records").insert({ cat: "leave", menu: "annual", data: data, updated_by: me.email }).select("*");
      if (r.error || !r.data || !r.data.length){ alert("저장하지 못했습니다: " + errMsg(r)); return null; } if (cfgX) Object.assign(cfgX, r.data[0]); else S.recs["leave.annual"].push(r.data[0]); return r.data[0]; }
    if ($("#mcSave")) $("#mcSave").onclick = async function(){ if (await saveCfg()){ toast("저장했습니다."); drawSettleMail(c, nav); } };
    if ($("#mcQ")) $("#mcQ").onclick = async function(){
      var o = cur(), to = MailCore.resolve(o.rcpt_to, {}, people), cc = MailCore.resolve(o.rcpt_cc, {}, people);
      if (!to.list.length){ alert("받는 사람을 먼저 정하세요."); return; }
      var toS = to.list.map(function(z){ return z.email; }).join(", "), ccS = cc.list.map(function(z){ return z.email; }).join(", ");
      if (!confirm(pm + " 정산 메일(" + rows.length + "명)을 대기열에 넣을까요?\n받는 사람: " + toS + (ccS ? "\n참조: " + ccS : "") + "\n\n지금 화면의 설정도 함께 저장합니다. 실제 발송은 다음 자동 실행 때 이뤄집니다.")) return;
      if (!(await saveCfg())) return;
      var mm = MailCore.settleMail(pm, rows, settleSendDate(pm).pay, o, sentM), key = "annual-settle|" + pm + "|" + (hist.filter(function(q){ return q.data.month === pm; }).length + 1) + "|manual";
      var qd = { list: "queue", kind: "annual-settle", month: pm, round: (sentM ? "추가" : "정기") + "(수동)", key: key, rule_name: "퇴직자 연차 정산(월별)", target: "퇴직자 " + rows.length + "명", org: "", email: toS, cc: ccS,
        people: rows.map(function(x){ return { id: x.id, target: x.data.target, org: x.data.org || "", retire: x.data.retire, final: (x.data.result || {}).final }; }), subject: mm.subject, body: mm.text, body_html: mm.emailHtml, due: todayStr(), status: "발송 대기" };
      var r = await sb.from("portal_records").insert({ cat: "att", menu: "automail", data: qd, updated_by: me.email }).select("*");
      if (r.error || !r.data || !r.data.length){ alert("대기열에 넣지 못했습니다: " + errMsg(r)); return; }
      (S.recs["att.automail"] = S.recs["att.automail"] || []).push(r.data[0]);
      for (var i = 0; i < rows.length; i++){ var x = rows[i], nd = Object.assign({}, x.data, { mail: { month: pm, key: key, status: "발송 대기", queued: todayStr() } });
        var u = await sb.from("portal_records").update({ data: nd, updated_by: me.email, updated_at: new Date().toISOString() }).eq("id", x.id).select("*"); if (!u.error && u.data && u.data[0]) Object.assign(x, u.data[0]); }
      toast("대기열에 넣었습니다."); drawSettleMail(c, nav); };
  }

  /* ---------- 법령정보 (홈 영역 + 전체 화면) ---------- */
  async function renderLawHome(){
    var host = $("#lawSec"); if (!host) return;
    try { await loadRecs("home", "laws"); } catch(e){ host.innerHTML = '<p class="hint">법령정보를 불러오지 못했습니다.</p>'; return; }
    if (!$("#lawSec")) return;
    var all = S.recs["home.laws"] || [], months = all.map(function(x){ return x.data.month || ""; }).sort(), last = months[months.length - 1] || "";
    $("#lawSec").innerHTML = '<div class="sec-h"><h2><a href="#/laws" class="h-link">⚖️ 법령정보 ›</a></h2><div class="tools"><span class="hint" style="font-size:12px">인사·노무 관련 법령 개정사항 · 매월 초 업데이트' + (last ? " · 최근 기준월 " + esc(last) : "") + '</span></div></div><div class="law-cols">' +
      LAW_STAGES.map(function(st){
        var l = all.filter(function(x){ return x.data.stage === st; }).sort(lawCmp);
        return '<section class="card2 lawc"><div class="sec-h"><h2><span class="badge ' + stCls(st) + '">' + st + '</span></h2><div class="tools"><span class="hint" style="font-size:12px">' + l.length + '건</span></div></div><ul class="law-list">' +
          (l.length ? l.slice(0, 5).map(function(x){ var d = x.data; return '<li><button data-law="' + x.id + '"><span class="tx">' + esc(d.target || "") + '</span><small>' + esc(d.law || "") + (st === "입법예고" ? (d.due ? " · 의견 마감 " + esc(d.due) : "") : (d.start ? " · 시행 " + esc(d.start) : "")) + '</small></button></li>'; }).join("") : '<li class="hint" style="font-size:12.5px;padding:8px">등록된 항목이 없습니다.</li>') + '</ul></section>';
      }).join("") + '</div>';
    $all("[data-law]", host).forEach(function(b){ b.onclick = function(){ genDetail(LAW_CAT, "laws", all.filter(function(x){ return x.id === b.dataset.law; })[0], renderLawHome); }; });
  }
  function renderLawPage(){
    app.innerHTML = shell('<div class="cat-head"><div class="crumb"><a href="#/">홈</a> › 법령정보</div><h1><span>⚖️</span>법령정보</h1><p class="hint" style="margin:4px 0 14px;font-size:13px">인사·노무 관련 법령의 입법예고 · 시행예정 · 시행 사항을 매월 초 정리합니다. 단계 버튼을 눌러 걸러 볼 수 있습니다.</p></div><div class="cat-wrap"><div class="cat-main" id="cm"></div></div>', "법령정보");
    wireShell(); renderGen(LAW_CAT, "laws", null);
  }

  /* ---------- 규정 · 매뉴얼: 규정 목록과 버전 관리 ---------- */
  var RULE_GROUPS = ["C. 인사 및 노무관리", "A. 경영", "B. 조직 및 직무권한", "D. 직무관리", "D-405. 안전보건관리규정 별지·별첨", "E. 재무관리", "F. 교육, 훈련", "G. 구매관리", "고용노동부 신고자료 (2025-06 취업규칙 변경신고)", "기타"];
  var ruleQ = "", ruleTab = "docs";
  function ruleCur(d){ var v = (d.versions || []).slice().sort(function(a, b){ return String(b.date || "").localeCompare(String(a.date || "")) || String(b.at || "").localeCompare(String(a.at || "")); }); return v[0] || null; }
  async function renderRules(c, sub){
    var host = $("#cm"), key = "rules.docs"; ruleTab = sub === "history" ? "history" : "docs";
    try { await loadRecs("rules", "docs"); } catch(err){ host.innerHTML = '<div class="banner danger">불러오지 못했습니다: ' + esc(err.message) + '</div>'; return; }
    if (!$("#cm")) return;
    var all = S.recs[key], w = can(key, "write");
    function rer(){ renderRules(c, sub); }
    var nav = '<nav class="subtabs"><a href="#/c/rules/docs" class="' + (ruleTab === "docs" ? "on" : "") + '">규정 목록</a><a href="#/c/rules/docs/history" class="' + (ruleTab === "history" ? "on" : "") + '">개정 이력</a></nav>';
    if (ruleTab === "history"){
      var vs = []; all.forEach(function(x){ (x.data.versions || []).forEach(function(v){ vs.push({ x: x, v: v }); }); });
      vs.sort(function(a, b){ return String(b.v.date || "").localeCompare(String(a.v.date || "")) || String(a.x.data.no || "").localeCompare(String(b.x.data.no || "")); });
      host.innerHTML = nav + '<div class="hint" style="font-size:12.5px;margin:-4px 0 12px">규정별로 올린 모든 버전을 시행일 순으로 보여 줍니다. 행을 누르면 그 규정의 버전 이력이 열립니다.</div><div class="tbl-box"><table class="rec compact"><thead><tr><th>시행(개정)일</th><th>번호</th><th>규정명</th><th>버전</th><th>개정 요지</th><th>파일</th><th>올린 사람</th></tr></thead><tbody>' +
        (vs.length ? vs.map(function(o){ return '<tr class="clk" data-rid="' + o.x.id + '"><td>' + esc(o.v.date || "") + '</td><td>' + esc(o.x.data.no || "") + '</td><td><b>' + esc(o.x.data.target || "") + '</b></td><td>' + esc(o.v.ver || "") + '</td><td>' + esc(o.v.note || "") + '</td><td>' + esc(o.v.name || "") + '</td><td>' + esc(o.v.by || "") + '</td></tr>'; }).join("") : '<tr><td colspan="7" class="hint" style="padding:18px">등록된 버전이 없습니다.</td></tr>') + '</tbody></table></div>';
      $all("tr[data-rid]", host).forEach(function(tr){ tr.onclick = function(){ ruleDetail(c, all.filter(function(x){ return x.id === tr.dataset.rid; })[0], rer); }; });
      return;
    }
    host.innerHTML = nav + '<div class="hint" style="font-size:12.5px;margin:-4px 0 12px">회사 사규와 고용노동부 신고 자료입니다. 규정을 누르면 현재 버전과 이전 버전을 볼 수 있고, 개정되면 "새 버전 올리기"로 파일을 추가합니다(이전 버전은 이력에 남습니다).</div>' +
      '<div class="rec-tools"><input type="search" id="rlQ" placeholder="규정명·번호 검색" value="' + esc(ruleQ) + '"><span class="grow"></span><span class="hint" id="rlCnt" style="font-size:12px"></span>' + (w ? '<button class="btn sm primary" id="rlAdd">+ 규정 추가</button>' : '') + '</div><div id="rlTbl"></div>';
    function draw(){
      var q = ruleQ.trim(), list = all.filter(function(x){ var d = x.data; return !q || [d.no, d.target, d.group, d.owner].join(" ").indexOf(q) >= 0; })
        .sort(function(a, b){ return RULE_GROUPS.indexOf(a.data.group) - RULE_GROUPS.indexOf(b.data.group) || String(a.data.no || "").localeCompare(String(b.data.no || ""), "ko", { numeric: true }); });
      $("#rlCnt").textContent = list.length + "개 규정";
      var h = "", cur = null;
      list.forEach(function(x){
        var d = x.data, v = ruleCur(d);
        if (d.group !== cur){ if (cur != null) h += '</tbody></table></div>'; cur = d.group; h += '<h3 class="ws-h" style="margin-top:16px">' + esc(cur || "기타") + '</h3><div class="tbl-box" style="max-height:none"><table class="rec compact"><thead><tr><th style="width:70px">번호</th><th>규정명</th><th>현재 버전</th><th>시행(개정)일</th><th>버전 수</th><th>담당</th><th></th></tr></thead><tbody>'; }
        h += '<tr class="clk" data-rid="' + x.id + '" tabindex="0"><td>' + esc(d.no || "") + '</td><td><b>' + esc(d.target || "") + '</b></td><td>' + (v ? esc(v.ver || "-") : '<span class="hint">파일 없음</span>') + '</td><td>' + (v ? esc(v.date || "") : "") + '</td><td>' + (d.versions || []).length + '</td><td>' + esc(d.owner || "") + '</td><td>' + (v && v.path ? '<button class="btn sm" data-view="' + x.id + '">열기</button>' : '') + '</td></tr>';
      });
      $("#rlTbl").innerHTML = list.length ? h + '</tbody></table></div>' : '<p class="hint" style="padding:18px">해당하는 규정이 없습니다.</p>';
      $all("#rlTbl tr[data-rid]").forEach(function(tr){ tr.onclick = function(){ ruleDetail(c, all.filter(function(x){ return x.id === tr.dataset.rid; })[0], rer); }; });
      $all("#rlTbl [data-view]").forEach(function(b){ b.onclick = function(e){ e.stopPropagation(); var x = all.filter(function(y){ return y.id === b.dataset.view; })[0]; openFile(ruleCur(x.data).path); }; });
    }
    draw();
    $("#rlQ").addEventListener("input", function(e){ ruleQ = e.target.value; draw(); });
    if ($("#rlAdd")) $("#rlAdd").onclick = function(){ ruleEdit(c, null, rer); };
  }
  function ruleEdit(c, x, after){
    var d = x ? x.data : { group: RULE_GROUPS[0] };
    var m = showModal('<h3>규정 ' + (x ? "정보 수정" : "추가") + '</h3><form class="f" id="rlf"><label>번호<input name="no" value="' + esc(d.no || "") + '" placeholder="예: 3-2"></label><label>분류<select name="group">' + RULE_GROUPS.map(function(g){ return '<option' + (g === d.group ? " selected" : "") + '>' + g + '</option>'; }).join("") + '</select></label>' +
      '<label class="full">규정명<input name="target" value="' + esc(d.target || "") + '" required></label><label>담당 부서·담당자<input name="owner" value="' + esc(d.owner || "") + '"></label><label>최초 제정일<input type="date" name="enacted" value="' + esc(d.enacted || "") + '"></label>' +
      '<label class="full">비고<textarea name="note" rows="3">' + esc(d.note || "") + '</textarea></label><div class="form-actions">' + (x && can("rules.docs", "edit") ? '<button type="button" class="btn danger" id="rlDel" style="margin-right:auto">규정 삭제</button>' : '') + '<button type="button" class="btn ghost" id="rlNo">취소</button><button class="btn primary">저장</button></div></form>', "mid");
    $("#rlNo", m).onclick = function(){ if (x) ruleDetail(c, x, after); else closeModal(); };
    if ($("#rlDel", m)) $("#rlDel", m).onclick = async function(){
      if (!confirm("'" + d.target + "' 규정과 올린 모든 버전 파일(" + (d.versions || []).length + "개)을 삭제할까요? 되돌릴 수 없습니다.")) return;
      var r = await sb.from("portal_records").delete().eq("id", x.id).select("id");
      if (r.error || !r.data || !r.data.length){ alert("삭제하지 못했습니다: " + errMsg(r)); return; }
      var paths = (d.versions || []).map(function(v){ return v.path; }).filter(Boolean); if (paths.length) sb.storage.from(BUCKET).remove(paths).then(function(){});
      S.recs["rules.docs"] = S.recs["rules.docs"].filter(function(y){ return y.id !== x.id; }); logp("rules.docs", "delete", d.target); closeModal(); after();
    };
    $("#rlf", m).addEventListener("submit", async function(e){
      e.preventDefault(); var fd = new FormData(e.target), data = Object.assign({}, d);
      ["no", "group", "target", "owner", "enacted", "note"].forEach(function(k){ var v = String(fd.get(k) || "").trim(); if (v) data[k] = v; else delete data[k]; });
      if (!data.versions) data.versions = [];
      var r = x ? await sb.from("portal_records").update({ data: data, updated_by: me.email, updated_at: new Date().toISOString() }).eq("id", x.id).select("*") : await sb.from("portal_records").insert({ cat: "rules", menu: "docs", data: data, updated_by: me.email }).select("*");
      if (r.error || !r.data || !r.data.length){ alert("저장하지 못했습니다: " + errMsg(r)); return; }
      if (x) Object.assign(x, r.data[0]); else S.recs["rules.docs"].push(r.data[0]);
      logp("rules.docs", x ? "edit" : "add", data.target); toast("저장했습니다."); after(); ruleDetail(c, x || r.data[0], after);
    });
  }
  function ruleDetail(c, x, after){
    var d = x.data, w = can("rules.docs", "write"), ed = can("rules.docs", "edit");
    var vs = (d.versions || []).slice().sort(function(a, b){ return String(b.date || "").localeCompare(String(a.date || "")) || String(b.at || "").localeCompare(String(a.at || "")); });
    var m = showModal('<div style="display:flex;justify-content:space-between;gap:10px"><div><span class="badge info">' + esc(d.group || "") + '</span><h3 style="font-size:18px;margin-top:6px">' + esc((d.no ? d.no + ". " : "") + (d.target || "")) + '</h3><div class="hint" style="font-size:12.5px">' + esc([d.owner ? "담당 " + d.owner : "", d.enacted ? "제정 " + d.enacted : ""].filter(Boolean).join(" · ")) + '</div></div><button class="btn sm ghost" id="dx">닫기 ✕</button></div>' +
      (d.note ? '<div class="banner info" style="margin:12px 0 0">' + esc(d.note) + '</div>' : '') +
      '<h4 style="margin:16px 0 6px;font-size:13px">버전 이력 (' + vs.length + ')</h4><div class="tbl-box" style="max-height:300px"><table class="rec compact" style="min-width:0"><thead><tr><th>버전</th><th>시행(개정)일</th><th>개정 요지</th><th>파일</th><th>올린 사람</th><th></th></tr></thead><tbody>' +
      (vs.length ? vs.map(function(v, i){ return '<tr class="' + (i === 0 ? "cur" : "") + '"><td><b>' + esc(v.ver || "-") + '</b>' + (i === 0 ? ' <span class="badge good">현재</span>' : '') + '</td><td>' + esc(v.date || "") + '</td><td style="white-space:normal;min-width:180px">' + esc(v.note || "") + '</td><td>' + esc(v.name || "") + '</td><td>' + esc(v.by || "") + '</td><td>' + (v.path ? '<button class="btn sm" data-vo="' + esc(v.path) + '">열기</button>' : '') + (ed ? ' <button class="btn sm ghost" data-vd="' + esc(v.id) + '">삭제</button>' : '') + '</td></tr>'; }).join("") : '<tr><td colspan="6" class="hint" style="padding:14px">아직 올린 파일이 없습니다.</td></tr>') + '</tbody></table></div>' +
      (w ? '<form class="f" id="rvf" style="margin-top:14px;border:1px dashed var(--line);border-radius:12px;padding:12px 14px"><div class="full" style="font-weight:700;font-size:13px">새 버전 올리기</div><label>버전<input name="ver" placeholder="예: 2026.01 개정" required></label><label>시행(개정)일<input type="date" name="date" value="' + todayStr() + '" required></label>' +
        '<label class="full">개정 요지<input name="note" placeholder="무엇이 바뀌었는지 한 줄로"></label><label class="full">파일 (PDF·한글·워드·엑셀, 30MB 이하)<input type="file" name="file" required></label><div class="form-actions"><button class="btn primary">올리기</button></div></form>' : '') +
      '<div class="modal-actions" style="margin-top:12px">' + (ed ? '<button class="btn" id="rlEd">규정 정보 수정</button>' : '') + '</div>', "wide");
    $("#dx", m).onclick = closeModal;
    if ($("#rlEd", m)) $("#rlEd", m).onclick = function(){ ruleEdit(c, x, after); };
    $all("[data-vo]", m).forEach(function(b){ b.onclick = function(){ openFile(b.dataset.vo); }; });
    async function saveVersions(list){
      var data = Object.assign({}, x.data, { versions: list });
      var r = await sb.from("portal_records").update({ data: data, updated_by: me.email, updated_at: new Date().toISOString() }).eq("id", x.id).select("*");
      if (r.error || !r.data || !r.data.length) throw new Error(errMsg(r));
      Object.assign(x, r.data[0]);
    }
    $all("[data-vd]", m).forEach(function(b){ b.onclick = async function(){
      var v = (d.versions || []).filter(function(z){ return String(z.id) === b.dataset.vd; })[0]; if (!v || !confirm("버전 '" + (v.ver || "") + "' (" + (v.name || "") + ")을 삭제할까요?")) return;
      try { await saveVersions((d.versions || []).filter(function(z){ return z !== v; })); if (v.path) sb.storage.from(BUCKET).remove([v.path]).then(function(){}); logp("rules.docs", "version-delete", d.target + " " + v.ver); after(); ruleDetail(c, x, after); } catch(err){ alert("삭제하지 못했습니다: " + err.message); }
    }; });
    if ($("#rvf", m)) $("#rvf", m).addEventListener("submit", async function(e){
      e.preventDefault(); var fd = new FormData(e.target), file = fd.get("file"), btn = $("#rvf .primary", m);
      if (!file || !file.size){ alert("파일을 고르세요."); return; } if (file.size > 30 * 1024 * 1024){ alert("30MB를 넘는 파일은 올릴 수 없습니다."); return; }
      btn.disabled = true; btn.textContent = "올리는 중…";
      try {
        var vid = Date.now().toString(36), path = "rules/docs/" + x.id + "/" + vid + "." + fileSafeExt(file.name);
        var up = await sb.storage.from(BUCKET).upload(path, file, { upsert: false, contentType: file.type || "application/octet-stream" }); if (up.error) throw up.error;
        await saveVersions((x.data.versions || []).concat([{ id: vid, ver: String(fd.get("ver")).trim(), date: fd.get("date"), note: String(fd.get("note") || "").trim(), path: path, name: file.name, size: file.size, by: me.name, at: new Date().toISOString() }]));
        logp("rules.docs", "version-add", d.target + " " + fd.get("ver")); toast("새 버전을 올렸습니다."); after(); ruleDetail(c, x, after);
      } catch(err){ alert("올리지 못했습니다: " + err.message); btn.disabled = false; btn.textContent = "올리기"; }
    });
  }

  /* ---------- 자동 메일 (근태 › 자동 메일): 규칙 · 발송 대기 · 수신 주소록 ---------- */
  var AM_SRC = [["wt:근로시간 단축자", "근로시간 단축자"], ["wt:재택근무 예외자", "재택근무 예외자"], ["absence:*", "휴직(전체)"], ["absence:육아휴직", "육아휴직"], ["absence:질병휴직", "질병휴직"], ["absence:가족돌봄휴직", "가족돌봄휴직"], ["leave:출산전후휴가", "출산전후휴가"], ["leave:배우자 출산휴가", "배우자 출산휴가"], ["leave:병가", "병가"], ["leave:*", "휴가(전체)"]];
  var AM_WHEN = [["rel", "기준일 기준 D±n일"], ["monthly", "매월 정해진 날 일괄"]];
  var AM_KINDS = ["직원", "직책자", "HR 담당", "유관부서"];
  var amTab = "rules", amPKind = "", amPF = {};
  var AM_PCOLS = [["kind", "구분"], ["target", "이름", "text"], ["company", "회사"], ["division", "부문"], ["org", "사업부"], ["hq", "본부"], ["office", "실"], ["team", "팀"], ["part", "파트"], ["position", "직책"], ["email", "회사 메일", "text"], ["email2", "개인 메일", "text"], ["role", "역할", "text"], ["scope", "담당 범위", "text"]];
  function amKind(src){ return String(src || "").split(":")[0] || "absence"; }
  function amSrcRecs(src, tagq){
    var p = String(src || "").split(":"), kind = p[0], t = p[1]; tagq = String(tagq || "").trim();
    var recs = kind === "wt" ? (S.recs["att.worktypes"] || []).filter(function(x){ return (x.data.list || "worktype") === "worktype" && wtHas(x.data, t); }) : (S.recs[kind + ".status"] || []).filter(function(x){ return t === "*" || x.data.type === t; });
    return recs.filter(function(x){ return !x.data.prior && (!tagq || [x.data.tags, x.data.type, x.data.content].join(" ").indexOf(tagq) >= 0); });
  }
  function amEventDate(rule, d){ return rule.event === "end" ? d.end : rule.event === "return" ? (d.return_date || (d.end ? addDay(d.end, 1) : "")) : d.start; }
  // 오늘 기준으로 이 규칙이 보내야 할 대상 [{rec, date, due}]
  function amTargets(rule, today){
    var out = [], t = today || todayStr(), now = parseD(t);
    amSrcRecs(rule.source, rule.tagq).forEach(function(x){
      var ev = amEventDate(rule, x.data); if (!ev) return;
      if (rule.when === "monthly"){
        var day = Math.min(+rule.day || 1, new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()), base = new Date(now.getFullYear(), now.getMonth() + (rule.scope === "next" ? 1 : 0), 1), ym = ymd(base).slice(0, 7);
        if (ev.slice(0, 7) === ym) out.push({ rec: x, date: ev, due: t.slice(0, 8) + pad(day) });
      } else { var due = addDay(ev, +rule.offset || 0); if (due >= addDay(t, -3) && due <= addDay(t, 14)) out.push({ rec: x, date: ev, due: due }); }
    });
    return out.sort(function(a, b){ return a.due.localeCompare(b.due); });
  }
  function amCtx(){ return { sender: me.name, today: todayStr() }; }
  function amBodyHtml(rule){ if (rule.body_html) return rule.body_html; return String(rule.body || "").split(/\n/).map(function(l){ return "<p>" + (esc(l) || "<br>") + "</p>"; }).join(""); }
  // 받는 사람: 새 형식(rcpt_to) → 예전 고정 수신자(to 문자열) → 예전 기본값(대상자 개인 메일 또는 주소록)
  function amRcpt(rule, d, people, which){
    if (which === "cc") return MailCore.resolve(rule.rcpt_cc || { extra: rule.cc || "" }, d, people);
    if (rule.rcpt_to) return MailCore.resolve(rule.rcpt_to, d, people);
    if (rule.to) return MailCore.resolve({ extra: rule.to }, d, people);
    var r = MailCore.resolve({ selfPersonal: !!d.email, self: !d.email }, d, people); return r;
  }
  /* 받는 사람 · 참조 선택기: 자동 대상 · 명단(직원 포함) · 팀 단위 · 직접 입력 */
  function amTeams(people){ var m = {}; people.forEach(function(p){ var x = p.data; if (x.inactive || !x.team || (x.kind && x.kind !== "직원" && x.kind !== "직책자")) return; var k = (x.org || "") + "|" + x.team; (m[k] = m[k] || { org: x.org || "", team: x.team, n: 0 }).n++; }); return Object.keys(m).sort().map(function(k){ return m[k]; }); }
  function rcpHtml(key, spec, people, opt){
    spec = MailCore.normSpec(spec); opt = opt || {};
    var chips = spec.teams.map(function(t){ return rcpTeamChip(t, people); }).join("") + spec.ids.map(function(id){ var p = people.filter(function(q){ return q.id === id; })[0]; return p ? rcpChip(p) : ''; }).join("");
    return '<div class="rcp" data-rcp="' + key + '">' +
      (opt.noSelf ? '' : '<div class="rcp-auto"><label><input type="checkbox" data-k="self"' + (spec.self ? " checked" : "") + '> 대상자 본인(회사 메일)</label><label><input type="checkbox" data-k="selfPersonal"' + (spec.selfPersonal ? " checked" : "") + '> 대상자 본인(개인 메일)</label><span class="rcp-lead">상위 직책자 <label><input type="checkbox" data-k="leader1"' + (spec.leader1 ? " checked" : "") + '> 1차</label><label><input type="checkbox" data-k="leader2"' + (spec.leader2 ? " checked" : "") + '> 2차</label><label><input type="checkbox" data-k="leader3"' + (spec.leader3 ? " checked" : "") + '> 3차</label></span><label><input type="checkbox" data-k="sameTeam"' + (spec.sameTeam ? " checked" : "") + '> 대상자와 같은 팀 전체</label></div>') +
      '<div class="rcp-chips">' + chips + '</div>' +
      '<div class="rcp-find"><input type="search" data-q placeholder="이름 · 팀 · 역할로 찾기 (팀원도 검색됩니다)"><span class="rcp-kinds"><button type="button" class="btn sm ghost" data-tq>👥 팀 ▾</button>' + AM_KINDS.filter(function(k){ return k !== "직원"; }).map(function(k){ return '<button type="button" class="btn sm ghost" data-kq="' + k + '">' + k + ' ▾</button>'; }).join("") + '</span><div class="rcp-sug" hidden></div></div>' +
      '<input data-extra placeholder="명단에 없는 주소 직접 입력 (쉼표로 여러 개)" value="' + esc(spec.extra || "") + '"></div>';
  }
  function rcpChip(p){ var x = p.data; return '<span class="rcp-chip" data-id="' + p.id + '" title="' + esc(x.email || "") + '"><b>' + esc(x.target) + '</b>' + (x.role || x.team || x.kind ? ' <small>' + esc(x.role || [x.org, x.team].filter(Boolean).join(" ") || x.kind) + '</small>' : '') + (x.inactive ? ' <small style="color:var(--danger-700)">퇴사·제외</small>' : '') + '<button type="button" data-rm>✕</button></span>'; }
  function rcpTeamChip(t, people){ var n = MailCore.teamMembers(people, t.org, t.team).length; return '<span class="rcp-chip team" data-team="' + esc((t.org || "") + "|" + t.team) + '" title="발송할 때의 조직도 기준 팀 전원"><b>👥 ' + esc((t.org ? t.org + " " : "") + t.team) + '</b> <small>' + n + '명</small><button type="button" data-rm>✕</button></span>'; }
  function rcpRead(box){ var o = { ids: $all(".rcp-chip[data-id]", box).map(function(c){ return c.dataset.id; }), teams: $all(".rcp-chip[data-team]", box).map(function(c){ var p = c.dataset.team.split("|"); return { org: p[0], team: p.slice(1).join("|") }; }), extra: ($("[data-extra]", box) || {}).value || "" };
    $all("[data-k]", box).forEach(function(c){ o[c.dataset.k] = c.checked; }); return o; }
  function rcpWire(box, people, onChange){
    var q = $("[data-q]", box), sug = $(".rcp-sug", box), act = people.filter(function(p){ return !p.data.inactive; });
    function ch(){ if (onChange) onChange(); }
    function wireChips(){ $all("[data-rm]", box).forEach(function(b){ b.onclick = function(){ b.parentNode.remove(); ch(); }; }); }
    function addHtml(h, sel){ if (!$(sel, box)){ $(".rcp-chips", box).insertAdjacentHTML("beforeend", h); wireChips(); ch(); } }
    function showTeams(s){ var ts = amTeams(people).filter(function(t){ return !s || (t.org + " " + t.team).indexOf(s) >= 0; });
      sug.innerHTML = ts.length ? '<div class="ep-h" style="padding:4px 8px">팀을 고르면 발송할 때의 조직도 기준 팀 전원이 들어갑니다</div>' + ts.map(function(t){ return '<button type="button" data-pteam="' + esc(t.org + "|" + t.team) + '"><b>👥 ' + esc((t.org ? t.org + " " : "") + t.team) + '</b> <small>' + t.n + '명</small></button>'; }).join("") : '<div class="hint" style="padding:6px 8px;font-size:12px">조직도에 팀 정보가 없습니다. 수신 주소록에서 조직도 엑셀을 먼저 올리세요.</div>'; sug.hidden = false;
      $all("[data-pteam]", sug).forEach(function(b){ b.onmousedown = function(e){ e.preventDefault(); var p = b.dataset.pteam.split("|"); addHtml(rcpTeamChip({ org: p[0], team: p.slice(1).join("|") }, people), '.rcp-chip[data-team="' + b.dataset.pteam.replace(/"/g, '\\"') + '"]'); }; }); }
    function show(list){ if (!list.length){ sug.innerHTML = '<div class="hint" style="padding:6px 8px;font-size:12px">맞는 사람이 없습니다. 수신 주소록에 먼저 등록하세요.</div>'; sug.hidden = false; return; }
      sug.innerHTML = list.slice(0, 40).map(function(p){ var x = p.data; return '<button type="button" data-pick="' + p.id + '"><b>' + esc(x.target) + '</b> <small>' + esc([x.kind, x.position || x.role, x.org, x.team].filter(Boolean).join(" · ")) + '</small><span class="hint">' + esc(x.email || "주소 없음") + '</span></button>'; }).join(""); sug.hidden = false;
      $all("[data-pick]", sug).forEach(function(b){ b.onmousedown = function(e){ e.preventDefault(); addHtml(rcpChip(people.filter(function(p){ return p.id === b.dataset.pick; })[0]), '.rcp-chip[data-id="' + b.dataset.pick + '"]'); }; }); }
    q.addEventListener("input", function(){ var s = q.value.trim(); if (!s){ sug.hidden = true; return; }
      var tm = amTeams(people).filter(function(t){ return (t.org + " " + t.team).indexOf(s) >= 0; }).length;
      show(act.filter(function(p){ var x = p.data; return [x.target, x.role, x.org, x.team, x.kind, x.position, x.email].join(" ").indexOf(s) >= 0; }));
      if (tm) sug.insertAdjacentHTML("afterbegin", '<button type="button" class="rcp-sug-team" data-tq2><b>👥 「' + esc(s) + '」 팀 ' + tm + '개 보기</b></button>'), $("[data-tq2]", sug).onmousedown = function(e){ e.preventDefault(); showTeams(s); }; });
    q.addEventListener("blur", function(){ setTimeout(function(){ sug.hidden = true; }, 150); });
    $("[data-tq]", box).onclick = function(){ showTeams(""); q.focus(); };
    $all("[data-kq]", box).forEach(function(b){ b.onclick = function(){ show(act.filter(function(p){ return p.data.kind === b.dataset.kq; })); q.focus(); }; });
    $all("[data-k]", box).forEach(function(c){ c.onchange = ch; }); var ex = $("[data-extra]", box); if (ex) ex.addEventListener("input", ch);
    wireChips();
  }
  function rcpSummary(r){ return r.list.map(function(x){ return '<span class="rcp-pv" title="' + esc(x.why) + '">' + esc(x.name ? x.name + " <" + x.email + ">" : x.email) + ' <small>' + esc(x.why) + '</small></span>'; }).join("") + r.missing.map(function(mm){ return '<span class="badge warn" style="margin:2px">' + esc(mm) + '</span>'; }).join(""); }
  function amSpecText(spec, people){ spec = MailCore.normSpec(spec); var a = []; if (spec.self) a.push("대상자 본인"); if (spec.selfPersonal) a.push("본인 개인 메일"); [1, 2, 3].forEach(function(i){ if (spec["leader" + i]) a.push("상위 직책자 " + i + "차"); }); if (spec.sameTeam) a.push("대상자 같은 팀 전체");
    spec.teams.forEach(function(t){ a.push("👥" + (t.org ? t.org + " " : "") + t.team); });
    spec.ids.forEach(function(id){ var p = people.filter(function(q){ return q.id === id; })[0]; if (p) a.push(p.data.target + (p.data.role ? "(" + p.data.role + ")" : "")); }); MailCore.splitMails(spec.extra).forEach(function(e){ a.push(e); }); return a.join(", "); }
  // 발송 규칙 탭의 고정 카드: 퇴직자 연차 정산(월별) — 설정은 휴가 › 연차유급휴가 관리 데이터(config)에 그대로 저장
  function settleRuleCard(people){
    if (!can("leave.annual", "read")) return "";
    var cx = (S.recs["leave.annual"] || []).filter(function(x){ return x.data.list === "config"; })[0], d = cx ? cx.data : {}, ym = todayStr().slice(0, 7), sd = settleSendDate(ym);
    var nx = todayStr() <= sd.send ? sd : settleSendDate(ymd(new Date(+ym.slice(0, 4), +ym.slice(5, 7), 1)).slice(0, 7));
    var toTxt = d.rcpt_to ? amSpecText(d.rcpt_to, people) : (d.to || "미지정"), ccTxt = d.rcpt_cc ? amSpecText(d.rcpt_cc, people) : (d.cc || "");
    return '<div class="am-rule fixed' + (d.enabled ? " on" : "") + '"><div class="am-h"><div><b>퇴직자 연차 정산(월별)</b> <span class="badge ' + (d.enabled ? "good" : "neutral") + '">' + (d.enabled ? "켜짐" : "꺼짐") + '</span> <span class="badge info">자동 발송</span> <span class="badge neutral">고정 규칙</span></div>' +
      '<div class="tools"><a class="btn sm" href="#/automail/settle">설정 · 미리보기</a></div></div>' +
      '<div class="hint" style="font-size:12.5px;margin-top:4px">대상: 그달 퇴사자 정산 기록(휴가 › 연차유급휴가 관리) · 시점: 급여일(25일, 휴일이면 직전 영업일) 기준 영업일 5일 전 · 다음 발송 ' + esc(md(nx.send)) + ' (급여일 ' + esc(md(nx.pay)) + ')</div>' +
      '<div class="hint" style="font-size:12.5px">받는 사람: ' + esc(toTxt || "미지정") + (ccTxt ? ' · 참조: ' + esc(ccTxt) : '') + '</div></div>';
  }
  function amNav(tab, qn, pn){ var t = [["", "발송 규칙"], ["settle", "퇴직자 연차 정산 메일"], ["queue", "발송 대기·기록"], ["people", "수신 주소록"]];
    return '<nav class="subtabs">' + t.filter(function(x){ return x[0] !== "settle" || can("leave.annual", "read"); }).map(function(x){ return '<a href="#/automail' + (x[0] ? "/" + x[0] : "") + '" class="' + ((tab || "rules") === (x[0] || "rules") ? "on" : "") + '">' + x[1] + (x[0] === "queue" && qn != null ? ' <span class="hint">' + qn + '</span>' : x[0] === "people" && pn != null ? ' <span class="hint">' + pn + '</span>' : '') + '</a>'; }).join("") + '</nav>'; }
  // 조직도 갱신 상태
  function rosterInfo(all){ if (!can("home.staff", "read")) return { logs: [], last: null, days: null, need: false, stale: false }; var logs = (all || S.recs["home.staff"] || []).filter(function(x){ return x.data.list === "roster_log"; }).map(function(x, i){ return { x: x, i: i }; }).sort(function(a, b){ return String(b.x.data.at || "").localeCompare(String(a.x.data.at || "")) || String(b.x.created_at || "").localeCompare(String(a.x.created_at || "")) || b.i - a.i; }).map(function(o){ return o.x; }), last = logs[0] ? logs[0].data : null, t = todayStr();
    var days = last ? Math.round((parseD(t) - parseD(last.at)) / 864e5) : null; return { logs: logs, last: last, days: days, need: !last || String(last.at).slice(0, 7) < t.slice(0, 7), stale: !last || days > 35 }; }
  // 자동 메일 요약(상단 📨 아이콘 · 창)
  async function amSummary(){
    await Promise.all([loadRecs("att", "automail"), loadStaff(), can("leave.annual", "read") ? loadRecs("leave", "annual") : null, can("att.worktypes", "read") ? loadRecs("att", "worktypes") : null, can("absence.status", "read") ? loadRecs("absence", "status") : null, can("leave.status", "read") ? loadRecs("leave", "status") : null]);
    var all = S.recs["att.automail"] || [], q = all.filter(function(x){ return x.data.list === "queue"; }), cfg = all.filter(function(x){ return x.data.list === "config"; })[0], t = todayStr(), wk = addDay(t, 6), keys = {};
    q.forEach(function(x){ keys[x.data.key] = 1; });
    var o = { wait: q.filter(function(x){ return x.data.status === "승인 대기"; }).length, noaddr: q.filter(function(x){ return x.data.status === "주소 필요"; }).length, ready: q.filter(function(x){ return x.data.status === "발송 대기"; }).length, soon: 0, last: cfg && cfg.data.last_run, roster: rosterInfo(S.recs["home.staff"] || []) };
    all.filter(function(x){ return x.data.list === "rule" && x.data.enabled; }).forEach(function(r){ amTargets(r.data, t).forEach(function(g){ if (g.due >= t && g.due <= wk && !keys[r.id + "|" + g.rec.id + "|" + g.date]) o.soon++; }); });
    if (can("leave.annual", "read")){ var ac = (S.recs["leave.annual"] || []).filter(function(x){ return x.data.list === "config"; })[0], ym = t.slice(0, 7), sd = settleSendDate(ym); o.settle = t <= sd.send ? sd : settleSendDate(ymd(new Date(+ym.slice(0, 4), +ym.slice(5, 7), 1)).slice(0, 7)); o.settleOn = !!(ac && ac.data.enabled); }
    return o;
  }
  async function amBadgeRefresh(){ var b = $("#amBadge"); if (!b) return; try { var o = await amSummary(), n = o.wait + o.noaddr + (o.roster.need ? 1 : 0); b = $("#amBadge"); if (!b) return; b.textContent = n; b.hidden = !n; b.title = (o.wait ? "승인 대기 " + o.wait + "건 " : "") + (o.noaddr ? "주소 필요 " + o.noaddr + "건 " : "") + (o.roster.need ? "인원 현황 갱신 필요" : ""); } catch(e){} }
  async function toggleAmPop(btn){
    var old = $("#amPop"); if (old){ old.remove(); return; } closeMega();
    var p = document.createElement("div"); p.id = "amPop"; p.className = "hd-pop"; p.innerHTML = '<p class="hint">불러오는 중…</p>'; document.body.appendChild(p);
    var r = btn.getBoundingClientRect(); p.style.top = (r.bottom + 6) + "px"; p.style.right = Math.max(8, window.innerWidth - r.right) + "px";
    var o; try { o = await amSummary(); } catch(e){ p.innerHTML = '<p class="hint">불러오지 못했습니다.</p>'; return; }
    function it(href, lab, val, sub, cls){ return '<a class="am-s' + (cls ? " " + cls : "") + '" href="' + href + '"><small>' + lab + '</small><b>' + val + '</b><small>' + sub + '</small></a>'; }
    p.innerHTML = '<div class="hd-pop-h"><b>📨 자동 메일</b><span class="hint">' + (o.last ? "발송기 마지막 실행 " + esc(o.last) : "발송기 실행 기록 없음") + '</span></div>' +
      (o.roster.need ? '<a class="banner warn" style="display:block;margin:0 0 8px;font-size:12.5px;text-decoration:none" href="#/staff">👥 ' + (o.roster.last ? "인원 현황 갱신 필요 — 마지막 갱신 " + esc(o.roster.last.at) : "인원 현황을 아직 올리지 않았습니다") + ' ›</a>' : '') +
      '<div class="am-pop-g">' + it("#/automail/queue", "승인 대기", o.wait + "<small>건</small>", o.wait ? "확인 후 승인 필요" : "없음", o.wait ? "hot" : "") + it("#/automail/queue", "발송 대기", o.ready + "<small>건</small>", "다음 실행 때 발송") +
      it("#/automail", "이번 주 발송 예정", o.soon + "<small>건</small>", todayStr().slice(5) + " ~ " + addDay(todayStr(), 6).slice(5)) + it("#/automail/queue", "주소 필요", o.noaddr + "<small>건</small>", o.noaddr ? "수신 주소록 확인" : "없음", o.noaddr ? "warn" : "") +
      (o.settle ? it("#/automail/settle", "연차 정산 메일", md(o.settle.send), o.settleOn ? "자동 발송 켜짐" : "꺼짐") : '') + '</div>' +
      '<a class="btn sm primary" style="display:block;text-align:center;margin-top:10px" href="#/automail">자동 메일 관리 ›</a>';
  }
  function closeMega(){ var x = $("#megaP"); if (x) x.remove(); var y = $("#amPop"); if (y) y.remove(); }
  function toggleMega(){
    if ($("#megaP")){ closeMega(); return; } closeMega();
    var cats = CATS.filter(catVisible), home = [["#/", "🏠 홈"]].concat(can("home.laws", "read") ? [["#/laws", "⚖️ 법령정보"]] : []).concat(canChg() ? [["#/overview", "📋 현황 종합"]] : []).concat(can("att.automail", "read") ? [["#/automail", "📨 자동 메일"]] : []).concat(can("home.staff", "read") ? [["#/staff", "👥 재직자 현황"]] : []).concat(isAdmin() ? [["#/admin", "🔐 권한 관리"]] : []);
    var p = document.createElement("div"); p.id = "megaP"; p.className = "mega";
    p.innerHTML = '<div class="mega-in"><div class="mega-h"><b>🐻 전체 메뉴</b><span class="grow"></span><button type="button" class="btn sm ghost" id="megaX">닫기 ✕</button></div><div class="mega-home">' + home.map(function(h){ return '<a href="' + h[0] + '">' + h[1] + '</a>'; }).join("") + '</div><div class="mega-grid">' +
      cats.map(function(c){ var ms = c.menus.filter(function(m){ return level(c.id + "." + m[0]) >= 1; }); return '<div class="mega-c"><a class="mega-t" href="' + (c.link ? c.link : "#/c/" + c.id) + '"' + (c.link ? ' target="_blank" rel="noopener"' : '') + '><span>' + c.ic + '</span>' + esc(c.name) + (c.link ? ' ↗' : '') + '</a>' + ms.map(function(m){ return '<a href="#/c/' + c.id + '/' + m[0] + '">' + esc(m[1]) + '</a>'; }).join("") + '</div>'; }).join("") + '</div></div>';
    document.body.appendChild(p);
    $("#megaX").onclick = closeMega; p.addEventListener("click", function(e){ if (e.target === p || (e.target.closest && e.target.closest("a"))) closeMega(); });
  }
  document.addEventListener("keydown", function(e){ if (e.key === "Escape") closeMega(); });
  window.addEventListener("hashchange", closeMega);
  document.addEventListener("mousedown", function(e){ var p = $("#amPop"); if (p && !p.contains(e.target) && !(e.target.closest && e.target.closest("#amIc"))) p.remove(); });
  async function renderAutoMailPage(sub){
    app.innerHTML = shell('<div class="cat-head"><div class="crumb"><a href="#/">홈</a> › 자동 메일</div><h1><span>📨</span>자동 메일</h1><p class="hint" style="margin:4px 0 14px;font-size:13px">휴가·휴직·근무형태 기록과 퇴직자 연차 정산에 맞춰 나가는 안내 메일을 한곳에서 관리합니다.</p></div><div class="cat-wrap"><div class="cat-main" id="cm"><p class="hint">불러오는 중…</p></div></div>', "자동 메일");
    wireShell();
    if (sub === "settle"){
      if (!can("leave.annual", "read")){ $("#cm").innerHTML = amNav("settle") + '<div class="banner warn">휴가 › 연차유급휴가 관리 권한이 있어야 볼 수 있습니다.</div>'; return; }
      try { await Promise.all([loadRecs("leave", "annual"), loadRecs("att", "automail"), loadStaff()]); } catch(e){ $("#cm").innerHTML = '<div class="banner danger">불러오지 못했습니다: ' + esc(e.message) + '</div>'; return; }
      if (!$("#cm")) return; var am = S.recs["att.automail"] || [];
      drawSettleMail(catById("leave"), amNav("settle", am.filter(function(x){ return x.data.list === "queue"; }).length, amPeopleAll().length) + '<div class="hint" style="font-size:12.5px;margin:-4px 0 10px">퇴직자별 정산 내역 확인·계산은 <a href="#/c/leave/annual/settle">휴가 › 연차유급휴가 관리 › 퇴직자 연차 정산</a>에서 합니다.</div>');
      return; }
    renderAutoMail(catById("att"), sub);
  }
  /* =====================================================================
     재직자 현황(공통 명단): 인원 현황 엑셀 월 업로드 → 자동 메일 · 연차 정산 · 휴가/휴직 입력 · 선부여에서 함께 사용
     동명이인은 이름 뒤 A·B로 구분하므로 이름(없으면 사번)으로 사람을 찾는다. 근속 기준일은 입사일(그룹사 전적일은 참고).
     ===================================================================== */
  function staffRecs(){ return (S.recs["home.staff"] || []).filter(function(x){ return x.data.list === "emp"; }); }
  function staffFind(name, empId){ name = String(name || "").trim(); var l = staffRecs();
    if (empId){ var e = l.filter(function(x){ return x.data.emp_id === empId; })[0]; if (e) return e; }
    var m = l.filter(function(x){ return String(x.data.target || "").trim() === name; }); return m.filter(function(x){ return !x.data.inactive; })[0] || m[0] || null; }
  async function loadStaff(){ if (!can("home.staff", "read")) return []; try { return await loadRecs("home", "staff"); } catch(e){ return []; } }
  // 자동 메일 명단: 수동 명단(HR 담당 · 유관부서 등) + 재직자 현황(직원 · 직책자)
  function amPeopleAll(){ var manual = (S.recs["att.automail"] || []).filter(function(x){ return x.data.list === "people" && x.data.source !== "roster"; });
    return manual.concat(staffRecs().map(function(x){ return { id: x.id, data: Object.assign({}, x.data, { kind: x.data.kind || rosterKind(x.data.position) }), staff: true }; })); }
  function normDate(v){ v = String(v == null ? "" : v).trim(); if (!v || v === "-") return ""; var m = v.match(/^(\d{4})[-.\/](\d{1,2})[-.\/](\d{1,2})/); if (m) return m[1] + "-" + pad(+m[2]) + "-" + pad(+m[3]);
    m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/); if (m){ var y = +m[3]; if (y < 100) y += y > 50 ? 1900 : 2000; return y + "-" + pad(+m[1]) + "-" + pad(+m[2]); }
    if (/^\d{5}(\.\d+)?$/.test(v)){ var d = new Date(Date.UTC(1899, 11, 30) + Math.floor(+v) * 864e5); return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate()); } return v; }
  function staffStatus(d){ return d.inactive ? (d.retire_src === "settle" && !d.roster_status ? "퇴직(정산 등록)" : /제외/.test(d.status || "") ? "퇴직(명단 제외)" : "퇴직") : (d.status || "재직"); }
  function staffLabel(x){ var d = x.data; return d.target + " · " + [d.emp_id, [d.org, d.team].filter(Boolean).join(" "), d.join ? "입사 " + d.join : "", staffStatus(d)].filter(Boolean).join(" · "); }
  function staffDatalist(id, withRetired){ return '<datalist id="' + id + '">' + staffRecs().filter(function(x){ return withRetired || !x.data.inactive; }).sort(function(a, b){ return String(a.data.target).localeCompare(String(b.data.target)); }).map(function(x){ return '<option value="' + esc(x.data.target) + '">' + esc(staffLabel(x).replace(x.data.target + " · ", "")) + '</option>'; }).join("") + '</datalist>'; }
  // 퇴직자 연차 정산을 수기로 저장하면 재직자 현황에도 퇴사로 반영(다음 달 인원 현황 업로드 전까지)
  async function syncStaffRetire(o){
    if (!can("home.staff", "write") || !o || !o.target || !o.retire) return; await loadStaff();
    var x = staffFind(o.target, o.emp_id), now = new Date().toISOString(), base = { inactive: true, last_day: o.retire, retire_src: "settle", retire_at: todayStr(), status: "퇴직" };
    if (x){ if (x.data.inactive && x.data.last_day === o.retire) return; var d = Object.assign({}, x.data, base); delete d.roster_status;
      var r = await sb.from("portal_records").update({ data: d, updated_by: me.email, updated_at: now }).eq("id", x.id).select("*"); if (!r.error && r.data && r.data[0]) Object.assign(x, r.data[0]); }
    else { var r2 = await sb.from("portal_records").insert({ cat: "home", menu: "staff", data: Object.assign({ list: "emp", target: o.target, emp_id: o.emp_id || "", org: o.org || "", team: o.team || "", join: o.join || "", kind: "직원", source: "manual" }, base), updated_by: me.email }).select("*");
      if (!r2.error && r2.data && r2.data[0]) (S.recs["home.staff"] = S.recs["home.staff"] || []).push(r2.data[0]); }
  }
  // 기록 입력 창: 이름 고르면 소속·팀 자동, 육아휴직 6개월 확인, 선부여 1년 미만/이상 판정
  function wireStaffPick(m, defKey, x){
    if (["leave", "absence", "worktypes", "advance"].indexOf(defKey) < 0) return;
    var inp = $('#rf input[name="target"]', m); if (!inp) return;
    loadStaff().then(function(){ if (!staffRecs().length || !document.body.contains(inp)) return;
      inp.setAttribute("list", "staffDL"); inp.setAttribute("autocomplete", "off"); inp.insertAdjacentHTML("afterend", staffDatalist("staffDL", defKey === "advance"));
      var info = document.createElement("div"); info.className = "full staff-info"; $("#rf", m).insertBefore(info, $("#rf", m).firstChild);
      function set(n, v){ var el = $('#rf [name="' + n + '"]', m); if (el && v != null && v !== "") el.value = v; }
      function check(fill){ var s = staffFind(inp.value), msg = [];
        if (s){ var d = s.data; if (fill){ set("org", d.org); set("team", d.team); }
          msg.push('<span class="hint">👥 ' + esc(staffLabel(s)) + (d.group_date ? ' · 그룹사 전적일 ' + esc(d.group_date) + '(참고)' : '') + '</span>');
          var st = ($('#rf [name="start"]', m) || {}).value || "", tp = ($('#rf [name="type"]', m) || {}).value || "";
          if (defKey === "absence" && /육아휴직/.test(tp) && st && d.join){ var six = addMon(d.join, 6); if (st < six) msg.push('<span class="banner warn" style="display:block;margin:4px 0 0">입사일 ' + esc(d.join) + ' 기준 휴직 시작일에 계속근로 6개월이 안 됩니다(6개월 되는 날 ' + esc(six) + '). 회사가 육아휴직을 거부할 수 있는 요건이니 확인 후 저장하세요.</span>'); }
          if (defKey === "advance" && d.join){ var st2 = st || todayStr(), ten = st2 < addMon(d.join, 12) ? "미만" : "이상", sel = $('#rf [name="tenure"]', m); if (sel && (fill || !sel.value)) sel.value = ten; msg.push('<span class="hint">입사 1년 ' + (ten === "미만" ? "미만" : "이상") + '(사용 기한 시작일 기준)</span>'); } }
        else if (inp.value.trim()) msg.push('<span class="hint">재직자 현황에 없는 이름입니다(동명이인은 이름 뒤 A·B 확인).</span>');
        info.innerHTML = msg.join("<br>"); }
      inp.addEventListener("change", function(){ check(true); }); ["start", "type"].forEach(function(n){ var el = $('#rf [name="' + n + '"]', m); if (el) el.addEventListener("change", function(){ check(false); }); });
      if (inp.value) check(false); });
  }
  /* ---------- 재직자 현황 화면 ---------- */
  var STAFF_COLS = [["_st", "상태"], ["emp_id", "사번", "text"], ["target", "이름", "text"], ["join", "입사일", "text"], ["utype", "사용자 유형"], ["company", "회사"], ["division", "부문"], ["org", "사업부"], ["hq", "본부"], ["office", "실"], ["team", "팀"], ["part", "파트"], ["position", "직책"], ["email", "회사 메일", "text"], ["last_day", "마지막 근로일", "text"]];
  var stF = { _st: "" }, stView = "active";
  async function renderStaff(){
    app.innerHTML = shell('<div class="cat-head"><div class="crumb"><a href="#/">홈</a> › 재직자 현황</div><h1><span>👥</span>재직자 현황</h1><p class="hint" style="margin:4px 0 14px;font-size:13px">매월 인원 현황 엑셀을 올려 관리하는 공통 명단입니다. 자동 메일(받는 사람·상위 직책자·같은 팀), 퇴직자 연차 정산, 휴가·휴직 기록 입력, 연차 선부여에서 함께 씁니다. 동명이인은 이름 뒤 A·B로 구분합니다.</p></div><div class="cat-wrap"><div class="cat-main" id="cm"><p class="hint">불러오는 중…</p></div></div>', "재직자 현황");
    wireShell();
    try { await loadRecs("home", "staff"); } catch(e){ $("#cm").innerHTML = '<div class="banner danger">불러오지 못했습니다: ' + esc(e.message) + '</div>'; return; }
    drawStaff();
  }
  function drawStaff(){
    var host = $("#cm"); if (!host) return; var all = staffRecs(), ros = rosterInfo(S.recs["home.staff"] || []), w = can("home.staff", "write");
    var cnt = { active: all.filter(function(x){ return !x.data.inactive; }).length, leave: all.filter(function(x){ return !x.data.inactive && /휴직/.test(x.data.status || ""); }).length, gone: all.filter(function(x){ return x.data.inactive; }).length, settle: all.filter(function(x){ return x.data.retire_src === "settle" && !x.data.roster_status; }).length };
    host.innerHTML = (ros.need ? '<div class="banner warn" style="margin-top:0">🗂 ' + (ros.last ? "이번 달 인원 현황을 아직 올리지 않았습니다. 마지막 갱신 " + esc(ros.last.at) + "(" + ros.days + "일 전)." : "인원 현황을 아직 올리지 않았습니다.") + ' 「인원 현황 엑셀 올리기」로 반영하세요.</div>' : '<div class="banner info" style="margin-top:0">🗂 마지막 갱신 ' + esc(ros.last.at) + ' · ' + esc(ros.last.by || "") + ' (' + esc(ros.last.file || "") + ')</div>') +
      '<div class="kpis" style="grid-template-columns:repeat(4,minmax(0,1fr));margin-bottom:10px">' + [["재직(휴직 포함)", cnt.active, "명"], ["휴직", cnt.leave, "명"], ["퇴직", cnt.gone, "명"], ["정산으로 먼저 등록된 퇴사", cnt.settle, "명"]].map(function(k){ return '<div class="kpi"><div class="k">' + k[0] + '</div><div class="v" style="font-size:22px">' + k[1] + '<small>' + k[2] + '</small></div></div>'; }).join("") + '</div>' +
      '<div class="rec-tools"><span class="st-pick">' + [["active", "재직(휴직 포함)"], ["gone", "퇴직"], ["all", "전체"]].map(function(v){ return '<button type="button" class="' + (stView === v[0] ? "on" : "") + '" data-sv="' + v[0] + '">' + v[1] + '</button>'; }).join("") + '</span><span class="grow"></span>' +
        (w ? '<button class="btn sm primary" id="stUp">🗂 인원 현황 엑셀 올리기</button><button class="btn sm" id="stAdd">+ 직접 추가</button>' : '') + '</div>' +
      (ros.logs.length ? '<details class="mapbox" style="margin:0 0 8px"><summary>갱신 이력 (' + ros.logs.length + ')</summary><div style="font-size:12.5px;padding:6px 10px">' + ros.logs.slice(0, 24).map(function(l){ var d = l.data; return esc(d.at) + ' · ' + esc(d.by || "") + ' · ' + esc(d.file || "") + ' · ' + d.total + '명 (신규 ' + d.add + ', 변경 ' + d.chg + ', 명단 제외 ' + d.gone + ')'; }).join("<br>") + '</div></details>' : '') +
      '<div class="pp-bar"><span class="hint" id="sfCnt"></span><span class="grow"></span><button type="button" class="btn sm ghost" id="sfReset">필터 초기화</button><button type="button" class="btn sm" id="sfXls">⬇ 엑셀 내려받기</button></div><div id="sfTbl"></div>';
    var base = all.filter(function(x){ return stView === "all" || (stView === "gone" ? x.data.inactive : !x.data.inactive); });
    function val(d, k){ return k === "_st" ? staffStatus(d) : String(d[k] == null ? "" : d[k]).trim(); }
    function pass(x, skip){ var d = x.data; return STAFF_COLS.every(function(c){ var v = stF[c[0]]; if (!v || c[0] === skip) return true; var cur = val(d, c[0]); return c[2] === "text" ? cur.toLowerCase().indexOf(v.toLowerCase()) >= 0 : (v === "(빈칸)" ? !cur : cur === v); }); }
    function table(){ var list = base.filter(function(x){ return pass(x); }).sort(function(a, b){ return String(a.data.org || "").localeCompare(String(b.data.org || "")) || String(a.data.team || "").localeCompare(String(b.data.team || "")) || String(a.data.target).localeCompare(String(b.data.target)); });
      var head = '<tr>' + STAFF_COLS.map(function(c){ return '<th>' + c[1] + '</th>'; }).join("") + '</tr><tr class="pp-f">' + STAFF_COLS.map(function(c){
        if (c[2] === "text") return '<th><input type="search" data-sf="' + c[0] + '" value="' + esc(stF[c[0]] || "") + '" placeholder="검색"></th>';
        var opts = {}, blank = false; base.forEach(function(x){ if (!pass(x, c[0])) return; var v = val(x.data, c[0]); if (v) opts[v] = (opts[v] || 0) + 1; else blank = true; });
        return '<th><select data-sf="' + c[0] + '"' + (stF[c[0]] ? ' class="on"' : '') + '><option value="">전체</option>' + Object.keys(opts).sort().map(function(k){ return '<option' + (k === stF[c[0]] ? " selected" : "") + ' value="' + esc(k) + '">' + esc(k) + ' (' + opts[k] + ')</option>'; }).join("") + (blank ? '<option value="(빈칸)"' + (stF[c[0]] === "(빈칸)" ? " selected" : "") + '>(빈칸)</option>' : '') + '</select></th>'; }).join("") + '</tr>';
      $("#sfTbl").innerHTML = '<div class="tbl-box pp-box"><table class="rec compact pp-tbl"><thead>' + head + '</thead><tbody>' + (list.length ? list.slice(0, 1500).map(function(x){ var d = x.data; return '<tr class="clk' + (d.inactive ? " ended" : "") + '" data-sid="' + x.id + '">' + STAFF_COLS.map(function(c){ var v = val(d, c[0]);
          if (c[0] === "_st") return '<td><span class="badge ' + (d.inactive ? (d.retire_src === "settle" && !d.roster_status ? "warn" : "neutral") : /휴직/.test(v) ? "info" : "good") + '">' + esc(v) + '</span>' + (d.source === "manual" ? ' <small class="hint" title="직접 입력">✍</small>' : '') + '</td>';
          if (c[0] === "target") return '<td><b>' + esc(v) + '</b></td>'; return '<td>' + esc(v) + '</td>'; }).join("") + '</tr>'; }).join("") : '<tr><td colspan="' + STAFF_COLS.length + '" class="hint" style="padding:18px">조건에 맞는 사람이 없습니다.</td></tr>') + '</tbody></table></div>';
      $("#sfCnt").textContent = list.length + "명 / " + base.length + "명";
      $all("#sfTbl select[data-sf]").forEach(function(s){ s.onchange = function(){ stF[s.dataset.sf] = s.value; table(); }; });
      $all("#sfTbl input[data-sf]").forEach(function(i){ i.addEventListener("change", function(){ stF[i.dataset.sf] = i.value.trim(); table(); }); });
      $all("#sfTbl tr[data-sid]").forEach(function(tr){ tr.onclick = function(){ if (w) staffEdit(all.filter(function(y){ return y.id === tr.dataset.sid; })[0]); }; });
      $("#sfXls").onclick = function(){ if (!window.XLSX){ alert("엑셀 도구를 불러오지 못했습니다."); return; } var ws = XLSX.utils.aoa_to_sheet([STAFF_COLS.map(function(c){ return c[1]; })].concat(list.map(function(x){ return STAFF_COLS.map(function(c){ return val(x.data, c[0]); }); }))); var wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "재직자 현황"); XLSX.writeFile(wb, "재직자현황_" + todayStr() + ".xlsx"); };
    }
    table();
    $("#sfReset").onclick = function(){ stF = {}; table(); };
    $all("[data-sv]", host).forEach(function(b){ b.onclick = function(){ stView = b.dataset.sv; drawStaff(); }; });
    if ($("#stUp")) $("#stUp").onclick = function(){ if (!window.XLSX){ alert("엑셀 도구를 불러오지 못했습니다. 새로고침 후 다시 시도하세요."); return; } openRosterUpload(function(){ loadRecs("home", "staff").then(drawStaff); }); };
    if ($("#stAdd")) $("#stAdd").onclick = function(){ staffEdit(null); };
  }
  function staffEdit(x){
    var d = x ? x.data : { status: "재직" }, F2 = [["target", "이름 (동명이인은 A·B)"], ["emp_id", "사번"], ["join", "입사일", "date"], ["group_date", "그룹사 전적일(참고)", "date"], ["utype", "사용자 유형"], ["company", "회사"], ["division", "부문"], ["org", "사업부"], ["hq", "본부"], ["office", "실"], ["team", "팀"], ["part", "파트"], ["position", "직책"], ["email", "회사 메일", "email"], ["last_day", "마지막 근로일", "date"], ["note", "비고"]];
    var m = showModal('<h3>재직자 ' + (x ? "수정" : "직접 추가") + '</h3><form class="f" id="sef">' + F2.map(function(f){ return '<label>' + f[1] + '<input name="' + f[0] + '" type="' + (f[2] || "text") + '" value="' + esc(d[f[0]] || "") + '"></label>'; }).join("") +
      '<label>재직 상태<select name="status">' + ["재직", "휴직", "퇴직"].map(function(s){ return '<option' + ((d.inactive ? "퇴직" : d.status || "재직") === s ? " selected" : "") + '>' + s + '</option>'; }).join("") + '</select></label>' +
      (x && x.data.retire_src === "settle" ? '<p class="full hint" style="font-size:12px">퇴직자 연차 정산(' + esc(x.data.retire_at || "") + ')에서 퇴사로 먼저 등록된 사람입니다. 다음 인원 현황 업로드 때 명단 기준으로 다시 맞춰집니다.</p>' : '') +
      '<div class="form-actions">' + (x && can("home.staff", "edit") ? '<button type="button" class="btn danger" id="seDel" style="margin-right:auto">삭제</button>' : '') + '<button type="button" class="btn ghost" id="seNo">취소</button><button class="btn primary">저장</button></div></form>', "wide");
    $("#seNo", m).onclick = closeModal;
    if ($("#seDel", m)) $("#seDel", m).onclick = async function(){ if (!confirm(d.target + " 님을 재직자 현황에서 삭제할까요? 퇴사자는 삭제하지 말고 「퇴직」으로 두는 것을 권합니다.")) return; var r = await sb.from("portal_records").delete().eq("id", x.id).select("id"); if (r.error || !r.data || !r.data.length){ alert("삭제하지 못했습니다: " + errMsg(r)); return; } S.recs["home.staff"] = S.recs["home.staff"].filter(function(y){ return y.id !== x.id; }); logChange("home.staff", "delete", d.target, d, {}); closeModal(); drawStaff(); };
    $("#sef", m).addEventListener("submit", async function(e){ e.preventDefault(); var fd = new FormData(e.target), data = Object.assign({}, d, { list: "emp" });
      F2.forEach(function(f){ data[f[0]] = String(fd.get(f[0]) || "").trim(); }); if (!data.target){ alert("이름을 넣으세요."); return; }
      var st = fd.get("status"); data.status = st; if (st === "퇴직"){ data.inactive = true; } else { delete data.inactive; delete data.retire_src; }
      data.kind = rosterKind(data.position); data.scope = rosterScope(data); if (!x) data.source = "manual";
      var dup = staffRecs().filter(function(y){ return (!x || y.id !== x.id) && y.data.target === data.target; })[0]; if (dup && !confirm("같은 이름(" + data.target + ")이 이미 있습니다. 동명이인이면 이름 뒤에 A·B를 붙이세요. 그래도 저장할까요?")) return;
      var r = x ? await sb.from("portal_records").update({ data: data, updated_by: me.email, updated_at: new Date().toISOString() }).eq("id", x.id).select("*") : await sb.from("portal_records").insert({ cat: "home", menu: "staff", data: data, updated_by: me.email }).select("*");
      if (r.error || !r.data || !r.data.length){ alert("저장하지 못했습니다: " + errMsg(r)); return; } if (x) Object.assign(x, r.data[0]); else S.recs["home.staff"].push(r.data[0]); logChange("home.staff", x ? "edit" : "add", data.target, x ? d : {}, data); closeModal(); toast("저장했습니다."); drawStaff(); });
  }

  // 조직도 엑셀 올리기 → 변경 확인 → 반영
  var ROSTER_COLS = [["target", "이름", /^(이름|성명|사원명|직원명)$/], ["emp_id", "사번", /^(사원 ?번호|사번|직원 ?번호)$/], ["company", "회사", /^(회사|법인|회사명|법인명)$/], ["division", "부문", /^부문$/],
    ["org", "사업부", /^(사업부|소속)$/], ["hq", "본부", /^본부$/], ["office", "실", /^실$/], ["team", "팀", /^(팀|팀명)$/], ["part", "파트", /^파트$/], ["position", "직책", /^직책$/],
    ["email", "회사 메일(로그인 아이디)", /로그인 ?아이디|회사 ?메일|e-?mail|이메일/i], ["status", "재직 상태", /재직 ?상태/],
    ["join", "입사일", /^입사 ?일(자)?$/], ["group_date", "그룹사 전적일(참고)", /전적 ?일/], ["utype", "사용자 유형", /사용자 ?유형/], ["site", "사업장", /^사업장$/], ["last_day", "마지막 근로일", /마지막 ?근로일|^퇴사 ?일(자)?$|^퇴직 ?일(자)?$/]];
  function rosterKind(pos){ pos = String(pos || "").trim(); return pos && pos !== "-" && !/팀원/.test(pos) ? "직책자" : "직원"; }
  function rosterScope(r){ return [r.part, r.team, r.office, r.hq, r.org, r.division].filter(function(v){ return v; })[0] || ""; }
  // 인원 현황의 퇴직일자(마지막 근로일) → 근무형태·휴직·휴가 기록 적용 종료일 자동 입력 + 퇴직 표기 (재직으로 돌아오면 원래 종료일로 되돌림)
  var RT_SRC = [["att.worktypes", "근무형태"], ["absence.status", "휴직"], ["leave.status", "휴가"]];
  function retirePlan(ro){ var ret = {}, act = {}, out = { close: [], mark: [], back: [], noPerm: [] }, today = todayStr();
    ro.forEach(function(r){ if (r.retired && r.last_day) ret[r.target] = r.last_day; else if (!r.retired) act[r.target] = 1; });
    RT_SRC.forEach(function(sx){ var key = sx[0];
      if (!can(key, "edit")){ if (can(key, "read")) out.noPerm.push(sx[1]); return; }
      (S.recs[key] || []).forEach(function(x){ var d = x.data || {}, nm = String(d.target || "").trim(); if (!nm || d.prior) return;
        var label = sx[1] + (d.type ? "(" + d.type + ")" : "") + (key === "att.worktypes" && d.list === "exception" ? " 예외 이력" : "");
        var orig = d.retired ? (d.retired.end_orig || "") : (d.end || ""), ld = ret[nm];
        var effEnd = orig || (key === "absence.status" && d.return_date ? addDay(d.return_date, -1) : "");
        if (ld){
          if (d.retired && d.retired.at === ld) return;
          var nd = Object.assign({}, d); nd.end = orig; delete nd.retired;
          if (d.start && d.start > ld){ nd.retired = { at: ld, end_orig: orig, set: today }; out.mark.push({ x: x, key: key, name: nm, label: label, data: nd, from: d.start }); return; }
          if (d.ended && !orig) { if (d.retired) out.back.push({ x: x, key: key, name: nm, label: label, data: nd, to: orig }); return; }
          if (effEnd && effEnd <= ld){ if (d.retired) out.back.push({ x: x, key: key, name: nm, label: label, data: nd, to: orig }); return; }
          nd.end = ld; nd.retired = { at: ld, end_orig: orig, set: today };
          out.close.push({ x: x, key: key, name: nm, label: label, data: nd, from: effEnd || "(없음)", to: ld });
        } else if (act[nm] && d.retired){ var bd = Object.assign({}, d, { end: d.retired.end_orig || "" }); delete bd.retired; out.back.push({ x: x, key: key, name: nm, label: label, data: bd, to: bd.end }); }
      }); });
    return out; }
  function openRosterUpload(done){
    var m = showModal('<h3>인원 현황 엑셀 올리기</h3><p class="hint" style="font-size:12.5px">매월 「인원 현황 데이터」 파일을 그대로 올리세요. 열 이름을 자동으로 알아보고, 반영 전에 지금 재직자 현황과 비교해 보여 줍니다. 퇴직자는 지우지 않고 마지막 근로일과 함께 남깁니다. 퇴직일자가 있는 사람은 근무형태·휴직·휴가 현황 기록의 적용 종료일도 퇴직일로 맞추고 「퇴직」으로 표시합니다(반영 전에 목록으로 보여 드립니다). <b>휴대폰 번호는 읽지도 저장하지도 않습니다.</b> 사람은 사번, 없으면 이름(동명이인은 A·B가 붙은 이름)으로 맞춥니다.</p>' +
      '<label class="btn" style="cursor:pointer;display:inline-block">📂 엑셀 파일 고르기<input type="file" id="roF" accept=".xlsx,.xls,.csv" hidden></label> <span class="hint" id="roName"></span><div id="roBody"></div>', "wide");
    var head = [], hIdx = 0, map = {}, fname = "", sheets = [], skipped = 0;
    $("#roF", m).onchange = async function(e){ var f = e.target.files[0]; if (!f) return; fname = f.name; $("#roName", m).textContent = f.name;
      await Promise.all(RT_SRC.map(function(sx){ return can(sx[0], "edit") ? loadRecs(sx[0].split(".")[0], sx[0].split(".")[1]).catch(function(){ return []; }) : null; }));
      try { var wb = XLSX.read(await f.arrayBuffer(), { type: "array", cellDates: true }); } catch(err){ $("#roBody", m).innerHTML = '<div class="banner danger">파일을 읽지 못했습니다: ' + esc(err.message) + '</div>'; return; }
      sheets = wb.SheetNames.map(function(n){ var aoa = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: "", raw: false, dateNF: "yyyy-mm-dd" }), hi = -1;
        for (var i = 0; i < Math.min(15, aoa.length); i++){ if (aoa[i].some(function(c){ return ROSTER_COLS[0][2].test(String(c).trim()); }) && aoa[i].some(function(c){ return ROSTER_COLS[10][2].test(String(c).trim()); })){ hi = i; break; } }
        return { name: n, aoa: aoa, hi: hi, use: false }; });
      var firstOk = sheets.filter(function(x){ return x.hi >= 0; })[0]; if (!firstOk){ $("#roBody", m).innerHTML = '<div class="banner danger">「이름」과 「로그인 아이디(메일)」 제목이 있는 시트를 찾지 못했습니다.</div>'; return; }
      firstOk.use = true; setHead(firstOk); draw(); };
    function setHead(sh){ hIdx = sh.hi; head = sh.aoa[sh.hi].map(function(c){ return String(c).trim(); }); map = {};
      ROSTER_COLS.forEach(function(c){ map[c[0]] = head.findIndex(function(h){ return c[2].test(h); }); }); }
    function curRows(){ var out = []; sheets.forEach(function(sh){ if (!sh.use || sh.hi < 0) return; var hd = sh.aoa[sh.hi].map(function(c){ return String(c).trim(); });
      sh.aoa.slice(sh.hi + 1).forEach(function(r){ var o = []; head.forEach(function(h, i){ var k = hd.indexOf(h); o[i] = k >= 0 ? r[k] : ""; }); out.push(o); }); }); return out; }
    function parse(){ var out = []; skipped = 0; curRows().forEach(function(r){ var o = {}; ROSTER_COLS.forEach(function(c){ var v = map[c[0]] >= 0 ? String(r[map[c[0]]] == null ? "" : r[map[c[0]]]).trim() : ""; o[c[0]] = v === "-" ? "" : v; });
      if (!o.target){ if (Object.keys(o).some(function(k){ return o[k]; })) skipped++; return; } ["join", "group_date", "last_day"].forEach(function(k){ o[k] = normDate(o[k]); });
      o.retired = /퇴직|퇴사/.test(o.status); o.kind = rosterKind(o.position); o.scope = rosterScope(o); out.push(o); }); return out; }
    var FLD = ["join", "group_date", "utype", "company", "division", "org", "hq", "office", "team", "part", "position", "site", "email", "status", "last_day"];
    var LBL = { join: "입사일", group_date: "전적일", utype: "사용자 유형", company: "회사", division: "부문", org: "사업부", hq: "본부", office: "실", team: "팀", part: "파트", position: "직책", site: "사업장", email: "메일", status: "재직 상태", last_day: "마지막 근로일" };
    function draw(){
      var ro = parse(), cur = staffRecs(), byEmp = {}, byName = {};
      cur.forEach(function(x){ if (x.data.emp_id) byEmp[x.data.emp_id] = x; var n = String(x.data.target || "").trim(); if (!byName[n] || (byName[n].data.inactive && !x.data.inactive)) byName[n] = x; });
      var seen = {}, dup = [], add = [], chg = [], keep = [], same = 0, used = {};
      ro.forEach(function(r){ var k = r.emp_id ? "#" + r.emp_id : r.target; if (seen[k] || seen["@" + r.target]) dup.push(r); seen[k] = 1; seen["@" + r.target] = 1;
        var ex = (r.emp_id && byEmp[r.emp_id]) || byName[r.target]; if (!ex || used[ex.id]){ add.push(r); return; } used[ex.id] = 1;
        var guard = ex.data.retire_src === "settle" && !ex.data.roster_status && !r.retired; if (guard) keep.push({ x: ex, r: r });
        var diffs = FLD.filter(function(f){ return String(ex.data[f] || "") !== String(r[f] || "") && !(f === "email" && !r.email) && !(guard && (f === "status" || f === "last_day")); });
        if (!guard && !!ex.data.inactive !== r.retired) diffs.push(r.retired ? "퇴직" : "복귀");
        if (diffs.length) chg.push({ x: ex, r: r, diffs: diffs, guard: guard }); else same++; });
      var gone = cur.filter(function(x){ return !used[x.id] && !x.data.inactive && x.data.source !== "manual"; });
      var act = ro.filter(function(r){ return !r.retired; }), noMail = act.filter(function(r){ return !/@/.test(r.email); }), noJoin = act.filter(function(r){ return !r.join; }), teams = {};
      act.forEach(function(r){ if (!r.team) return; var k = (r.org || "") + " " + r.team; teams[k] = teams[k] || { lead: false }; if (r.kind === "직책자" && !r.part) teams[k].lead = true; });
      var noLead = Object.keys(teams).filter(function(k){ return !teams[k].lead; });
      var RP = retirePlan(ro), rpN = RP.close.length + RP.mark.length + RP.back.length;
      function lst(arr, f){ return arr.length ? '<div class="ro-list">' + arr.slice(0, 200).map(f).join("") + (arr.length > 200 ? '<div class="hint">… 외 ' + (arr.length - 200) + '명</div>' : '') + '</div>' : ''; }
      $("#roBody", m).innerHTML = '<div class="ro-sheets">읽을 시트: ' + sheets.map(function(sh, i){ return '<label' + (sh.hi < 0 ? ' class="hint" title="명단 형식(이름·로그인 아이디 제목)이 아니라 건너뜀"' : '') + '><input type="checkbox" data-sh="' + i + '"' + (sh.use ? " checked" : "") + (sh.hi < 0 ? " disabled" : "") + '> ' + esc(sh.name) + '</label>'; }).join("") + (skipped ? ' <span class="hint">· 이름 없는 줄 ' + skipped + '개는 건너뜀</span>' : '') + '</div>' +
        '<details class="mapbox" style="margin:10px 0"><summary>열 매핑 확인·변경 (' + (hIdx + 1) + '번째 줄을 제목으로 읽음 · 휴대폰 열은 읽지 않음)' + (map.target < 0 || map.email < 0 || map.join < 0 ? ' <span class="badge danger">필수 열 미지정</span>' : '') + '</summary><div class="pgrid">' +
        ROSTER_COLS.map(function(c){ return '<label>' + c[1] + '<select data-map="' + c[0] + '"><option value="-1">(없음)</option>' + head.map(function(h, i){ return /휴대폰|핸드폰|전화|연락처|주민/.test(h) ? '' : '<option value="' + i + '"' + (map[c[0]] === i ? " selected" : "") + '>' + esc(h || "(빈 제목 " + (i + 1) + ")") + '</option>'; }).join("") + '</select></label>'; }).join("") + '</div></details>' +
        '<div class="kpis" style="grid-template-columns:repeat(5,minmax(0,1fr));margin:8px 0">' + [["올린 인원", ro.length, "재직·휴직 " + act.length + " · 퇴직 " + (ro.length - act.length)], ["신규", add.length, ""], ["변경", chg.length, "입퇴사·조직·직책 등"], ["명단에서 빠짐", gone.length, "퇴직(명단 제외)로 표시"], ["변경 없음", same, ""]].map(function(k){ return '<div class="kpi"><div class="k">' + k[0] + '</div><div class="v" style="font-size:22px">' + k[1] + '<small>명</small></div>' + (k[2] ? '<div class="s">' + k[2] + '</div>' : '') + '</div>'; }).join("") + '</div>' +
        (keep.length ? '<div class="banner warn" style="font-size:12.5px">퇴직자 연차 정산으로 먼저 퇴사 등록했는데 이번 명단에는 재직·휴직으로 나온 사람 ' + keep.length + '명: ' + esc(keep.map(function(k){ return k.r.target + "(" + (k.x.data.last_day || "") + " 퇴사)"; }).join(", ")) + ' — 명단이 아직 반영 전일 수 있어 <b>퇴직 상태를 유지</b>합니다. 실제로 재직 중이면 재직자 현황에서 직접 바꾸세요.</div>' : '') +
        (noMail.length || dup.length || noLead.length || noJoin.length ? '<div class="banner warn" style="font-size:12.5px">' + (noMail.length ? "메일 없는 재직자 " + noMail.length + "명: " + esc(noMail.slice(0, 15).map(function(r){ return r.target; }).join(", ")) + (noMail.length > 15 ? " 외" : "") + "<br>" : "") + (noJoin.length ? "입사일 없는 재직자 " + noJoin.length + "명: " + esc(noJoin.slice(0, 15).map(function(r){ return r.target; }).join(", ")) + "<br>" : "") + (dup.length ? "같은 사번·이름이 두 번 이상(동명이인이면 이름 뒤 A·B 확인): " + esc(dup.map(function(r){ return r.target; }).join(", ")) + "<br>" : "") + (noLead.length ? "직책자(팀장 등)가 없는 팀 " + noLead.length + "개: " + esc(noLead.slice(0, 12).join(", ")) + (noLead.length > 12 ? " 외" : "") + " — 이 팀 사람의 상위 직책자 1차는 그 위(실장·본부장 등)로 잡힙니다" : "") + '</div>' : '') +
        (add.length ? '<h4 class="ro-h">신규 ' + add.length + '명</h4>' + lst(add, function(r){ return '<span>' + esc(r.target) + ' <small>' + esc([r.org, r.team, r.position, r.join ? "입사 " + r.join : "", r.retired ? "퇴직 " + (r.last_day || "") : ""].filter(Boolean).join(" · ")) + '</small></span>'; }) : '') +
        (chg.length ? '<h4 class="ro-h">변경 ' + chg.length + '명</h4>' + lst(chg, function(c){ return '<span>' + esc(c.r.target) + ' <small>' + esc(c.diffs.map(function(f){ return f === "복귀" ? "퇴직 → 재직" : f === "퇴직" ? "재직 → 퇴직(" + (c.r.last_day || "") + ")" : LBL[f] + " " + (c.x.data[f] || "-") + "→" + (c.r[f] || "-"); }).join(" / ")) + '</small></span>'; }) : '') +
        (gone.length ? '<h4 class="ro-h">명단에서 빠진 사람 ' + gone.length + '명 <span class="hint" style="font-weight:500">(지우지 않고 「퇴직(명단 제외)」로 표시해 자동 메일 대상에서 뺍니다. 직접 추가한 사람은 건드리지 않습니다)</span></h4>' + lst(gone, function(x){ return '<span>' + esc(x.data.target) + ' <small>' + esc([x.data.org, x.data.team].filter(Boolean).join(" ")) + '</small></span>'; }) : '') +
        (rpN || RP.noPerm.length ? '<h4 class="ro-h">퇴사자 현황 기록 종료 ' + (RP.close.length + RP.mark.length) + '건' + (RP.back.length ? ' · 되돌림 ' + RP.back.length + '건' : '') + ' <span class="hint" style="font-weight:500">(근무형태·휴직·휴가 현황에서 퇴직일자가 있는 사람의 기록 — 적용 종료일을 퇴직일로 바꾸고 「퇴직」으로 표시합니다. 원래 종료일은 보관합니다)</span></h4>' +
          (RP.noPerm.length ? '<div class="hint" style="font-size:12px">' + esc(RP.noPerm.join("·")) + ' 현황은 수정 권한이 없어 건너뜁니다.</div>' : '') +
          lst(RP.close, function(o){ return '<span>' + esc(o.name) + ' <small>' + esc(o.label) + ' · 종료일 ' + esc(o.from) + ' → ' + esc(o.to) + '</small></span>'; }) +
          lst(RP.mark, function(o){ return '<span>' + esc(o.name) + ' <small>' + esc(o.label) + ' · ' + esc(o.from) + ' 시작 예정 → 퇴직으로 종료 표시(날짜 유지)</small></span>'; }) +
          lst(RP.back, function(o){ return '<span>' + esc(o.name) + ' <small>' + esc(o.label) + ' · 재직(또는 퇴직일 변경)으로 종료일 ' + esc(o.to || "(없음)") + '로 되돌림</small></span>'; }) : '') +
        '<div class="form-actions"><button type="button" class="btn ghost" id="roNo">취소</button><button type="button" class="btn primary" id="roOk"' + (map.target < 0 ? " disabled" : "") + '>이대로 반영</button></div>';
      $all("[data-map]", m).forEach(function(s){ s.onchange = function(){ map[s.dataset.map] = +s.value; draw(); }; });
      $all("[data-sh]", m).forEach(function(c){ c.onchange = function(){ sheets[+c.dataset.sh].use = c.checked; draw(); }; });
      $("#roNo", m).onclick = closeModal;
      $("#roOk", m).onclick = async function(){ var b = this; if (!confirm("신규 " + add.length + "명, 변경 " + chg.length + "명, 명단 제외 " + gone.length + "명을 재직자 현황에 반영할까요?" + (rpN ? "\n퇴사자 현황 기록 종료 " + (RP.close.length + RP.mark.length) + "건" + (RP.back.length ? ", 되돌림 " + RP.back.length + "건" : "") + "도 함께 반영합니다." : ""))) return; b.disabled = true; b.textContent = "반영 중…";
        try {
          var now = new Date().toISOString(), today = todayStr();
          function pick(r){ var o = { list: "emp", source: "roster", roster_at: today, roster_status: r.status || "", kind: r.kind, scope: r.scope || "" }; ["target", "emp_id"].concat(FLD).forEach(function(f){ o[f] = r[f] || ""; }); if (r.retired) o.inactive = true; return o; }
          var ins = add.map(function(r){ return { cat: "home", menu: "staff", data: pick(r), updated_by: me.email }; });
          var ups = chg.map(function(c){ var d = Object.assign({}, c.x.data, pick(c.r)); if (!c.r.email) d.email = c.x.data.email || "";
              if (c.guard){ d.inactive = true; d.status = c.x.data.status || "퇴직"; d.last_day = c.x.data.last_day || ""; delete d.roster_status; }
              else if (!c.r.retired){ delete d.inactive; delete d.inactive_at; delete d.retire_src; delete d.retire_at; }
              return { id: c.x.id, data: d }; })
            .concat(gone.map(function(x){ return { id: x.id, data: Object.assign({}, x.data, { inactive: true, inactive_at: today, status: "명단 제외" }) }; }));
          for (var i = 0; i < ins.length; i += 300){ var r1 = await sb.from("portal_records").insert(ins.slice(i, i + 300)); if (r1.error) throw r1.error; b.textContent = "반영 중… 신규 " + Math.min(i + 300, ins.length) + " / " + ins.length; }
          for (var j = 0; j < ups.length; j += 15){ var rs = await Promise.all(ups.slice(j, j + 15).map(function(u){ return sb.from("portal_records").update({ data: u.data, updated_by: me.email, updated_at: now }).eq("id", u.id).select("id"); }));
            rs.forEach(function(r2){ if (r2.error) throw r2.error; }); b.textContent = "반영 중… 변경 " + Math.min(j + 15, ups.length) + " / " + ups.length; }
          var rpAll = RP.close.concat(RP.mark).concat(RP.back);
          for (var q = 0; q < rpAll.length; q += 15){ var rq = await Promise.all(rpAll.slice(q, q + 15).map(function(o){ return sb.from("portal_records").update({ data: o.data, updated_by: me.email, updated_at: now }).eq("id", o.x.id).select("id"); }));
            rq.forEach(function(r2){ if (r2.error) throw r2.error; }); b.textContent = "반영 중… 퇴사자 기록 " + Math.min(q + 15, rpAll.length) + " / " + rpAll.length; }
          rpAll.forEach(function(o){ var bf = o.x.data; o.x.data = o.data; logChange(o.key, "edit", o.name + " · 퇴사 자동 종료", bf, o.data); });
          var r3 = await sb.from("portal_records").insert({ cat: "home", menu: "staff", data: { list: "roster_log", at: today, by: me.name, file: fname, total: ro.length, active: act.length, add: add.length, chg: chg.length, gone: gone.length, no_mail: noMail.length, kept: keep.length, ret_close: RP.close.length + RP.mark.length, ret_back: RP.back.length }, updated_by: me.email }); if (r3.error) throw r3.error;
          logp("home.staff", "roster", fname + " +" + add.length + " ~" + chg.length + " -" + gone.length);
          delete S.recs["home.staff"]; closeModal(); toast("재직자 현황을 반영했습니다."); done(); amBadgeRefresh();
        } catch(err){ alert("반영하지 못했습니다: " + (err.message || err)); b.disabled = false; b.textContent = "이대로 반영"; } };
    }
  }
  async function renderAutoMail(c, sub){
    var host = $("#cm"), key = "att.automail"; amTab = ["queue", "people"].indexOf(sub) >= 0 ? sub : "rules";
    host.innerHTML = '<p class="hint">불러오는 중…</p>';
    try { await Promise.all([loadRecs("att", "automail"), loadStaff(), can("leave.annual", "read") ? loadRecs("leave", "annual") : null, can("att.worktypes", "read") ? loadRecs("att", "worktypes") : null, can("absence.status", "read") ? loadRecs("absence", "status") : null, can("leave.status", "read") ? loadRecs("leave", "status") : null]); }
    catch(err){ host.innerHTML = '<div class="banner danger">불러오지 못했습니다: ' + esc(err.message) + '</div>'; return; }
    if (!$("#cm")) return;
    var all = S.recs[key], rules = all.filter(function(x){ return x.data.list === "rule"; }), queue = all.filter(function(x){ return x.data.list === "queue"; }), people = amPeopleAll(), w = can(key, "write");
    function rer(){ renderAutoMail(c, sub); }
    var cfg = all.filter(function(x){ return x.data.list === "config"; })[0];
    var h = amNav(amTab === "rules" ? "" : amTab, queue.length, people.length) +
      '<div class="banner ' + (cfg && cfg.data.last_run ? "info" : "warn") + '" style="margin-top:0">' + (cfg && cfg.data.last_run ? "발송기 마지막 실행: " + esc(cfg.data.last_run) + " · " + esc(cfg.data.last_msg || "") : "아직 발송기가 실행된 적이 없습니다. GitHub 저장소 Secrets(SUPABASE_SERVICE_KEY · SMTP_USER · SMTP_PASS)를 등록해야 실제 메일이 나갑니다.") + '</div>';
    if (amTab === "rules"){
      h += '<div class="hint" style="font-size:12.5px;margin:0 0 12px">근무형태 현황·휴직·휴가 기록의 시작/종료일에 맞춰 메일을 보냅니다. 본문은 서식 있게 쓸 수 있고, <b>{이름}</b>·<b>{휴직 예정일}</b> 같은 값은 대상자마다 자동으로 바뀝니다. 받는 사람·참조는 대상자 본인 · 상위 직책자 · 수신 주소록 명단에서 여러 명 고를 수 있습니다. 규칙마다 <b>자동 발송</b> 또는 <b>승인 후 발송</b>을 고르고, 꺼 둔 규칙은 아무것도 보내지 않습니다.</div>' +
        '<div class="rec-tools"><span class="grow"></span>' + (w ? '<button class="btn sm primary" id="amAdd">+ 규칙 추가</button>' : '') + '</div><div class="am-rules">' + settleRuleCard(people) +
        (rules.length ? rules.sort(function(a, b){ return String(a.data.target).localeCompare(String(b.data.target)); }).map(function(x){ var d = x.data, tg = amTargets(d);
          var toTxt = d.rcpt_to ? amSpecText(d.rcpt_to, people) : (d.to || "대상자 본인"), ccTxt = d.rcpt_cc ? amSpecText(d.rcpt_cc, people) : (d.cc || "");
          return '<div class="am-rule' + (d.enabled ? " on" : "") + '"><div class="am-h"><div><b>' + esc(d.target) + '</b> <span class="badge ' + (d.enabled ? "good" : "neutral") + '">' + (d.enabled ? "켜짐" : "꺼짐") + '</span> <span class="badge info">' + (d.mode === "auto" ? "자동 발송" : "승인 후 발송") + '</span></div>' +
            '<div class="tools">' + (w ? '<button class="btn sm" data-amt="' + x.id + '">' + (d.enabled ? "끄기" : "켜기") + '</button><button class="btn sm" data-ame="' + x.id + '">수정</button>' : '') + '<button class="btn sm" data-amp="' + x.id + '">대상·본문 미리보기 (' + tg.length + ')</button></div></div>' +
            '<div class="hint" style="font-size:12.5px;margin-top:4px">대상: ' + esc((AM_SRC.filter(function(s){ return s[0] === d.source; })[0] || ["", d.source])[1]) + ' · 기준일: ' + (d.event === "end" ? "종료일" : d.event === "return" ? "복직일" : "시작일") + ' · ' +
            (d.when === "monthly" ? "매월 " + (d.day || 1) + "일에 " + (d.scope === "next" ? "다음 달" : "이번 달") + " 해당자 일괄" : "기준일 " + ((+d.offset || 0) === 0 ? "당일" : (+d.offset < 0 ? (-d.offset) + "일 전" : d.offset + "일 후"))) + (d.tagq ? " · 조건: 「" + esc(d.tagq) + "」 포함" : "") + '</div>' +
            '<div class="hint" style="font-size:12.5px">받는 사람: ' + esc(toTxt) + (ccTxt ? ' · 참조: ' + esc(ccTxt) : '') + '</div><div class="am-sub">제목: ' + esc(d.subject || "") + '</div></div>'; }).join("") : '<p class="hint" style="padding:14px">등록된 규칙이 없습니다.</p>') + '</div>';
    } else if (amTab === "queue"){
      var qs = queue.slice().sort(function(a, b){ return String(b.data.due || "").localeCompare(String(a.data.due || "")) || String(b.created_at || "").localeCompare(String(a.created_at || "")); });
      var ros2 = rosterInfo(S.recs["home.staff"] || []); if (ros2.stale && people.some(function(x){ return x.staff; })) h += '<div class="banner warn" style="margin-top:0">👥 재직자 현황(인원 현황)이 ' + ros2.days + '일 전 기준입니다. 상위 직책자 · 팀 단위 받는 사람이 실제와 다를 수 있으니 <a href="#/staff">재직자 현황</a>에서 최신 인원 현황을 올리세요.</div>';
      h += '<div class="hint" style="font-size:12.5px;margin:0 0 12px">발송기가 만든 메일입니다. "승인 대기"는 내용을 확인하고 승인하면 다음 실행 때 발송됩니다. "주소 필요"는 수신 주소록을 채우면 다음 실행 때 다시 시도합니다. 행을 누르면 실제 본문을 볼 수 있습니다.</div>' +
        '<div class="tbl-box"><table class="rec compact"><thead><tr><th>발송 예정일</th><th>규칙</th><th>대상</th><th>받는 사람</th><th>참조</th><th>제목</th><th>상태</th><th>발송 시각</th><th></th></tr></thead><tbody>' +
        (qs.length ? qs.map(function(x){ var d = x.data; return '<tr class="clk" data-qid="' + x.id + '"><td>' + esc(d.due || "") + '</td><td>' + (d.kind === "annual-settle" ? '<span class="badge info">연차 정산</span> ' + esc(d.month || "") + ' ' + esc(d.round || "") : esc(d.rule_name || "")) + '</td><td><b>' + esc(d.target || "") + '</b>' + (d.people && d.people.length ? '<small class="hint" style="display:block;font-size:11.5px;max-width:200px">' + esc(d.people.map(function(p){ return p.target; }).join(", ")) + '</small>' : '') + '</td><td style="font-size:12px;max-width:220px">' + esc(d.email || "") + (d.warn && d.warn.length ? '<br><span class="badge warn" title="' + esc(d.warn.join(" / ")) + '">확인 ' + d.warn.length + '</span>' : '') + '</td><td style="font-size:12px;max-width:200px">' + esc(d.cc || "") + '</td><td>' + esc(d.subject || "") + '</td><td><span class="badge ' + stCls(d.status || "") + '"' + (d.error ? ' title="' + esc(d.error) + '"' : '') + '>' + esc(d.status || "") + '</span></td><td>' + esc(String(d.sent_at || "").slice(0, 16).replace("T", " ")) + '</td><td>' + (w && d.status === "승인 대기" ? '<button class="btn sm primary" data-qok="' + x.id + '">승인</button>' : '') + '</td></tr>'; }).join("") : '<tr><td colspan="9" class="hint" style="padding:18px">아직 만들어진 메일이 없습니다.</td></tr>') + '</tbody></table></div>';
    } else {
      var ros = rosterInfo(S.recs["home.staff"] || []), PK = [""].concat(AM_KINDS).concat(["퇴사·제외"]);
      var pl = people.filter(function(x){ var d = x.data; if (amPKind === "퇴사·제외") return !!d.inactive; if (d.inactive) return false; return !amPKind || (d.kind || "직원") === amPKind; }).sort(function(a, b){ return AM_KINDS.indexOf(a.data.kind || "직원") - AM_KINDS.indexOf(b.data.kind || "직원") || String(a.data.org || "").localeCompare(String(b.data.org || "")) || String(a.data.team || "").localeCompare(String(b.data.team || "")) || String(a.data.target).localeCompare(String(b.data.target)); });
      h += (ros.need ? '<div class="banner warn" style="margin-top:0">👥 ' + (ros.last ? "이번 달 인원 현황을 아직 올리지 않았습니다. 마지막 갱신 " + esc(ros.last.at) + "(" + ros.days + "일 전)." : "인원 현황을 아직 올리지 않았습니다.") + ' <a href="#/staff">재직자 현황</a>에서 「인원 현황 엑셀 올리기」로 반영하세요.</div>' : ros.last ? '<div class="banner info" style="margin-top:0">👥 직원 · 직책자는 <a href="#/staff">재직자 현황</a> 기준입니다 · 마지막 갱신 ' + esc(ros.last.at) + ' · ' + esc(ros.last.by || "") + '</div>' : '') +
        '<div class="hint" style="font-size:12.5px;margin:0 0 12px">자동 메일의 받는 사람·참조 명단입니다. <b>직원 · 직책자</b>는 <b>재직자 현황</b>(매월 인원 현황 엑셀 업로드)에서 가져옵니다. 수정도 재직자 현황에서 합니다. 대상자 본인 주소, 상위 직책자 1·2·3차(파트장 → 팀장 → 실장 → 본부장 → 사업부장 순), 같은 팀(파트가 아닌 팀 기준)을 찾을 때 씁니다. <b>HR 담당 · 유관부서</b>는 여기서 직접 추가하며 인원 현황 갱신에 영향받지 않습니다. 퇴직자는 「퇴사·제외」로 옮겨 발송 대상에서만 뺍니다.</div>' +
        '<div class="rec-tools"><span class="st-pick">' + PK.map(function(k){ var n = people.filter(function(x){ return k === "퇴사·제외" ? x.data.inactive : !x.data.inactive && (!k || (x.data.kind || "직원") === k); }).length; return '<button type="button" class="' + (amPKind === k ? "on" : "") + '" data-pk2="' + k + '">' + (k || "전체(재직)") + ' <small>' + n + '</small></button>'; }).join("") + '</span><span class="grow"></span>' + (can("home.staff", "read") ? '<a class="btn sm" href="#/staff">👥 재직자 현황 ›</a>' : '') + (w ? '<button class="btn sm" id="amPaste">엑셀 붙여넣기</button><button class="btn sm primary" id="amPAdd">+ HR 담당 · 유관부서 추가</button>' : '') + '</div>' +
        
        '<div class="pp-bar"><span class="hint" id="ppCnt"></span><span class="grow"></span><button type="button" class="btn sm ghost" id="ppReset">필터 초기화</button><button type="button" class="btn sm" id="ppXls">⬇ 엑셀 내려받기</button></div><div id="ppTbl"></div>';
    }
    host.innerHTML = h;
    async function save(x, patch){ var data = Object.assign({}, x.data, patch); var r = await sb.from("portal_records").update({ data: data, updated_by: me.email, updated_at: new Date().toISOString() }).eq("id", x.id).select("*"); if (r.error || !r.data || !r.data.length){ alert("저장하지 못했습니다: " + errMsg(r)); return false; } Object.assign(x, r.data[0]); return true; }
    async function add(data){ var r = await sb.from("portal_records").insert({ cat: "att", menu: "automail", data: data, updated_by: me.email }).select("*"); if (r.error || !r.data || !r.data.length){ alert("저장하지 못했습니다: " + errMsg(r)); return null; } all.push(r.data[0]); return r.data[0]; }
    function byId(id){ return all.filter(function(x){ return x.id === id; })[0]; }
    $all("[data-amt]", host).forEach(function(b){ b.onclick = async function(){ var x = byId(b.dataset.amt); if (!x.data.enabled && !confirm("'" + x.data.target + "' 규칙을 켤까요?\n" + (x.data.mode === "auto" ? "자동 발송 규칙입니다. 발송기가 실행되면 메일이 바로 나갑니다." : "승인 후 발송 규칙입니다. 메일은 '승인 대기'로 쌓이고 승인해야 나갑니다."))) return; if (await save(x, { enabled: !x.data.enabled })){ logp(key, "rule-toggle", x.data.target + " " + (x.data.enabled ? "on" : "off")); rer(); } }; });
    $all("[data-ame]", host).forEach(function(b){ b.onclick = function(){ amRuleEdit(byId(b.dataset.ame)); }; });
    $all("[data-amp]", host).forEach(function(b){ b.onclick = function(){ amPreview(byId(b.dataset.amp)); }; });
    if ($("#amAdd")) $("#amAdd").onclick = function(){ amRuleEdit(null); };
    $all("[data-qok]", host).forEach(function(b){ b.onclick = async function(e){ e.stopPropagation(); var x = byId(b.dataset.qok); if (!confirm(x.data.target + " 메일(받는 사람: " + (x.data.email || "주소 없음") + ")을 승인할까요? 다음 발송기 실행 때 발송됩니다.")) return; if (await save(x, { status: "발송 대기", approved_by: me.name })) rer(); }; });
    $all("tr[data-qid]", host).forEach(function(tr){ tr.onclick = function(){ var d = byId(tr.dataset.qid).data; var m = showModal('<div style="display:flex;justify-content:space-between;gap:10px"><h3>' + esc(d.subject || "") + '</h3><button class="btn sm ghost" id="dx">닫기 ✕</button></div><p class="hint" style="font-size:12.5px">받는 사람: ' + esc(d.email || "주소 없음") + (d.cc ? ' · 참조: ' + esc(d.cc) : '') + ' · ' + esc(d.status || "") + (d.error ? " · " + esc(d.error) : "") + '</p>' + (d.warn && d.warn.length ? '<div class="banner warn">' + d.warn.map(esc).join("<br>") + '</div>' : '') +
      (d.body_html ? '<div class="mail-pv mail-html">' + cleanHtml(d.body_html) + '</div>' : '<div class="wraptext" style="font-size:13.5px;line-height:1.7;background:var(--paper-0);border-radius:10px;padding:12px 14px">' + esc(d.body || "") + '</div>'), "wide"); $("#dx", m).onclick = closeModal; }; });
    $all("[data-pk2]", host).forEach(function(b){ b.onclick = function(){ amPKind = b.dataset.pk2; rer(); }; });
    if ($("#ppTbl")) drawPeople(pl, w);
    function drawPeople(base, canW){
      var C = AM_PCOLS, f = amPF;
      function val(d, k){ return k === "kind" ? (d.inactive ? "퇴사·제외" : d.kind || "직원") : String(d[k] == null ? "" : d[k]).trim(); }
      function pass(x, skip){ var d = x.data; return C.every(function(c){ var v = f[c[0]]; if (!v || c[0] === skip) return true; var cur = val(d, c[0]); return c[2] === "text" ? cur.toLowerCase().indexOf(v.toLowerCase()) >= 0 : (v === "(빈칸)" ? !cur : cur === v); }); }
      var list = base.filter(function(x){ return pass(x); });
      var head = '<tr>' + C.map(function(c){ return '<th>' + c[1] + '</th>'; }).join("") + '</tr><tr class="pp-f">' + C.map(function(c){
        if (c[2] === "text") return '<th><input type="search" data-pf="' + c[0] + '" value="' + esc(f[c[0]] || "") + '" placeholder="검색"></th>';
        var opts = {}, blank = false; base.forEach(function(x){ if (!pass(x, c[0])) return; var v = val(x.data, c[0]); if (v) opts[v] = (opts[v] || 0) + 1; else blank = true; });
        var ks = Object.keys(opts).sort(); return '<th><select data-pf="' + c[0] + '"' + (f[c[0]] ? ' class="on"' : '') + '><option value="">전체</option>' + ks.map(function(k){ return '<option' + (k === f[c[0]] ? " selected" : "") + ' value="' + esc(k) + '">' + esc(k) + ' (' + opts[k] + ')</option>'; }).join("") + (blank ? '<option value="(빈칸)"' + (f[c[0]] === "(빈칸)" ? " selected" : "") + '>(빈칸)</option>' : '') + '</select></th>'; }).join("") + '</tr>';
      $("#ppTbl").innerHTML = '<div class="tbl-box pp-box"><table class="rec compact pp-tbl"><thead>' + head + '</thead><tbody>' + (list.length ? list.slice(0, 1500).map(function(x){ var d = x.data; return '<tr class="clk' + (d.inactive ? " ended" : "") + '" data-pid="' + x.id + '">' + C.map(function(c){ var v = val(d, c[0]);
          if (c[0] === "kind") return '<td><span class="badge ' + (d.inactive ? "neutral" : d.kind === "직책자" ? "info" : d.kind === "HR 담당" ? "good" : d.kind === "유관부서" ? "warn" : "neutral") + '">' + esc(v) + '</span>' + (x.staff ? ' <small class="hint" title="재직자 현황(' + esc(d.roster_at || "직접 입력") + ')">👥</small>' : '') + '</td>';
          if (c[0] === "target") return '<td><b>' + esc(v) + '</b></td>'; if (c[0] === "email" && !v) return '<td><span class="badge warn">없음</span></td>'; return '<td>' + esc(v) + '</td>'; }).join("") + '</tr>'; }).join("") + (list.length > 1500 ? '<tr><td colspan="' + C.length + '" class="hint">… 1,500명까지만 표시합니다. 필터로 좁혀 보세요.</td></tr>' : '')
        : '<tr><td colspan="' + C.length + '" class="hint" style="padding:18px">조건에 맞는 명단이 없습니다.</td></tr>') + '</tbody></table></div>';
      $("#ppCnt").textContent = list.length + "명 / " + base.length + "명" + (Object.keys(f).some(function(k){ return f[k]; }) ? " (필터 적용 중)" : "");
      $all("#ppTbl select[data-pf]").forEach(function(sel){ sel.onchange = function(){ f[sel.dataset.pf] = sel.value; drawPeople(base, canW); }; });
      $all("#ppTbl input[data-pf]").forEach(function(inp){ inp.addEventListener("change", function(){ f[inp.dataset.pf] = inp.value.trim(); drawPeople(base, canW); var n = $('#ppTbl input[data-pf="' + inp.dataset.pf + '"]'); if (n) n.focus(); }); });
      $all("#ppTbl tr[data-pid]").forEach(function(tr){ tr.onclick = function(){ var px = base.filter(function(y){ return y.id === tr.dataset.pid; })[0]; if (px && px.staff){ if (confirm("직원 · 직책자는 재직자 현황에서 고칩니다. 재직자 현황으로 갈까요?")) location.hash = "#/staff"; return; } if (canW) amPersonEdit(byId(tr.dataset.pid)); }; });
      $("#ppReset").onclick = function(){ amPF = {}; f = amPF; drawPeople(base, canW); };
      $("#ppXls").onclick = function(){ if (!window.XLSX){ alert("엑셀 도구를 불러오지 못했습니다."); return; } var ws = XLSX.utils.aoa_to_sheet([C.map(function(c){ return c[1]; })].concat(list.map(function(x){ return C.map(function(c){ return val(x.data, c[0]); }); }))); var wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "수신 주소록"); XLSX.writeFile(wb, "수신주소록_" + todayStr() + ".xlsx"); };
    }
    if ($("#amPAdd")) $("#amPAdd").onclick = function(){ amPersonEdit(null); };
    if ($("#amPaste")) $("#amPaste").onclick = function(){ promptModal("엑셀 붙여넣기", "「구분 · 이름 · 소속 · 팀 · 회사 메일 · 개인 메일 · 역할 · 담당 범위」 순서로 복사해 붙여 넣으세요(제목 줄은 있어도 됩니다). 구분은 직원 / 직책자 / HR 담당 / 유관부서. 이미 있는 이름+소속은 내용이 바뀝니다.", "", true, async function(v){
      var rows = v.split(/\r?\n/).map(function(l){ return l.split("\t").map(function(s){ return s.trim(); }); }).filter(function(p){ return p[1] && (/@/.test(p[4] || "") || /@/.test(p[5] || "")); }), n = 0;
      for (var i = 0; i < rows.length; i++){ var p = rows[i], d = { list: "people", kind: AM_KINDS.indexOf(p[0]) >= 0 ? p[0] : "직원", target: p[1], org: p[2] || "", team: p[3] || "", email: p[4] || "", email2: p[5] || "", role: p[6] || "", scope: p[7] || "" };
        var ex = people.filter(function(x){ return !x.staff && x.data.target === d.target && (x.data.org || "") === d.org; })[0]; if (ex){ if (await save(ex, d)) n++; } else if (await add(d)) n++; }
      toast(n + "명을 저장했습니다."); rer(); }); };
    function amPersonEdit(x){
      var d = x ? x.data : { kind: amPKind || "HR 담당" };
      var m = showModal('<h3>수신 명단 ' + (x ? "수정" : "추가") + '</h3><form class="f" id="ppf"><label>구분<select name="kind">' + AM_KINDS.map(function(k){ return '<option' + ((d.kind || "직원") === k ? " selected" : "") + '>' + k + '</option>'; }).join("") + '</select></label><label>이름<input name="target" value="' + esc(d.target || "") + '" required></label>' +
        '<label>소속(사업부)<input name="org" value="' + esc(d.org || "") + '"></label><label>팀<input name="team" value="' + esc(d.team || "") + '"></label><label>직책<input name="position" value="' + esc(d.position || "") + '"></label><label>상태<select name="inactive"><option value="">재직</option><option value="1"' + (d.inactive ? " selected" : "") + '>퇴사·제외</option></select></label><label>회사 메일<input name="email" type="email" value="' + esc(d.email || "") + '"></label><label>개인 메일<input name="email2" type="email" value="' + esc(d.email2 || "") + '"></label>' +
        '<label class="full">역할 메모<input name="role" value="' + esc(d.role || "") + '" placeholder="예: HR실장, 급여 담당, GA 비품, HRBP"></label><label class="full">담당 범위 (직책자만, 쉼표로 여러 개)<input name="scope" value="' + esc(d.scope || "") + '" placeholder="예: 커뮤니티팀, 마케팅본부 · 사업부 전체를 맡으면 소속명(예: CC)"></label>' +
        '<div class="form-actions">' + (x && can(key, "edit") ? '<button type="button" class="btn danger" id="ppDel" style="margin-right:auto">삭제</button>' : '') + '<button type="button" class="btn ghost" id="ppNo">취소</button><button class="btn primary">저장</button></div></form>', "mid");
      $("#ppNo", m).onclick = closeModal;
      if ($("#ppDel", m)) $("#ppDel", m).onclick = async function(){ if (!confirm(x.data.target + " 님을 명단에서 삭제할까요?")) return; var r = await sb.from("portal_records").delete().eq("id", x.id).select("id"); if (r.error || !r.data || !r.data.length){ alert("삭제하지 못했습니다: " + errMsg(r)); return; } S.recs[key] = all.filter(function(y){ return y.id !== x.id; }); logChange(key, "delete", x.data.target, x.data, {}); closeModal(); rer(); };
      $("#ppf", m).addEventListener("submit", async function(e){ e.preventDefault(); var fd = new FormData(e.target), data = Object.assign({}, x ? x.data : {}, { list: "people" }); ["kind", "target", "org", "team", "position", "email", "email2", "role", "scope"].forEach(function(k){ data[k] = String(fd.get(k) || "").trim(); }); if (fd.get("inactive")) data.inactive = true; else { delete data.inactive; delete data.inactive_at; }
        if (!/@/.test(data.email + data.email2)){ alert("회사 메일이나 개인 메일 중 하나는 넣으세요."); return; }
        var ppB = x ? x.data : {}, ok = x ? await save(x, data) : await add(data); if (ok){ logChange(key, x ? "person-edit" : "person-add", data.target, ppB, data); closeModal(); toast("저장했습니다."); rer(); } });
    }
    function amPreview(x){
      var d = x.data, tg = amTargets(d), body = amBodyHtml(d);
      var m = showModal('<div style="display:flex;justify-content:space-between;gap:10px"><div><h3>' + esc(d.target) + ' · 대상 미리보기</h3><p class="hint" style="margin-top:4px">' + (d.when === "monthly" ? (d.scope === "next" ? "다음 달" : "이번 달") + " 해당자" : "발송 예정일이 3일 전~14일 뒤인 대상") + ' ' + tg.length + '명</p></div><button class="btn sm ghost" id="dx">닫기 ✕</button></div>' +
        (tg.length ? '<div class="tbl-box" style="max-height:200px;margin-top:8px"><table class="rec compact" style="min-width:0"><thead><tr><th>발송 예정일</th><th>이름</th><th>소속</th><th>기준일</th><th>받는 사람</th></tr></thead><tbody>' + tg.map(function(t, i){ var r = t.rec.data, rr = amRcpt(d, r, people, "to"); return '<tr class="clk" data-pv="' + i + '"><td>' + t.due + '</td><td><b>' + esc(r.target || "") + '</b></td><td>' + esc([r.org, r.team].filter(Boolean).join(" ")) + '</td><td>' + esc(t.date) + '</td><td style="font-size:12px">' + (rr.list.length ? esc(rr.list.map(function(z){ return z.email; }).join(", ")) : '<span class="badge warn">주소 필요</span>') + '</td></tr>'; }).join("") + '</tbody></table></div>' : '<p class="hint" style="padding:12px 0">지금은 해당하는 대상이 없습니다.</p>') +
        '<h4 style="margin:14px 0 6px;font-size:13px">메일 미리보기' + (tg.length ? ' <span class="hint" style="font-weight:500">(대상 행을 누르면 그 사람 기준으로 바뀝니다)</span>' : '') + '</h4><div id="pvR" style="font-size:12.5px;margin-bottom:6px"></div><div class="am-sub" id="pvS"></div><div class="mail-pv mail-html" id="pvB"></div>', "wide");
      function show(r){ var to = amRcpt(d, r, people, "to"), cc = amRcpt(d, r, people, "cc"); $("#pvR", m).innerHTML = '<b>받는 사람</b> ' + (rcpSummary(to) || '<span class="badge warn">없음</span>') + (cc.list.length || cc.missing.length ? '<br><b>참조</b> ' + rcpSummary(cc) : '');
        $("#pvS", m).textContent = "제목: " + MailCore.fill(d.subject, r, amCtx()); $("#pvB", m).innerHTML = cleanHtml(MailCore.fill(body, r, amCtx(), { html: true, mark: true })); }
      show(tg[0] ? tg[0].rec.data : { target: "홍길동", org: "MS", team: "○○팀", type: "예시", start: todayStr(), end: addDay(todayStr(), 30) });
      $("#dx", m).onclick = closeModal; $all("[data-pv]", m).forEach(function(tr){ tr.onclick = function(){ show(tg[+tr.dataset.pv].rec.data); }; });
    }
    function mailForms(){ var out = []; (S.pages || []).forEach(function(p){ var t = document.createElement("template"); t.innerHTML = p.body_html || "";
      $all("details", t.content).forEach(function(dt){ var s = dt.querySelector("summary"), b = dt.querySelector(".acc-b"); var name = s ? s.textContent.trim() : ""; if (b && /양식|메일/.test(name)) out.push({ name: name, page: p.title, cat: p.cat, html: b.innerHTML }); }); }); return out; }
    function amRuleEdit(x){
      var d = x ? Object.assign({}, x.data) : { list: "rule", source: AM_SRC[2][0], event: "start", when: "rel", offset: -7, mode: "approve", enabled: false, subject: "", body_html: "", rcpt_to: { self: true } };
      if (!d.rcpt_to){ d.rcpt_to = d.to ? { extra: d.to } : { self: true, selfPersonal: true }; } if (!d.rcpt_cc) d.rcpt_cc = { extra: d.cc || "" };
      function sel(name, opts, cur){ return '<select name="' + name + '">' + opts.map(function(o){ return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(cur) ? " selected" : "") + '>' + esc(o[1]) + '</option>'; }).join("") + '</select>'; }
      var forms = [], ros = rosterInfo(S.recs["home.staff"] || []);
      var m = showModal('<div class="am-ed-h"><h3>발송 규칙 ' + (x ? "수정" : "추가") + '</h3><nav class="am-steps">' + [["1", "① 발송 조건"], ["2", "② 받는 사람"], ["3", "③ 본문"], ["4", "④ 미리보기"]].map(function(s){ return '<button type="button" data-step="' + s[0] + '" class="' + (s[0] === "1" ? "on" : "") + '">' + s[1] + '</button>'; }).join("") + '</nav></div>' +
        '<div class="am-pane" data-pane="1"><form class="f" id="amf" onsubmit="return false"><label class="full">규칙 이름<input name="target" value="' + esc(d.target || "") + '" required></label>' +
        '<label>대상' + sel("source", AM_SRC, d.source) + '</label><label>기준일' + sel("event", [["start", "시작일"], ["end", "종료일"], ["return", "복직일(종료 다음 날)"]], d.event) + '</label>' +
        '<label>보내는 시점' + sel("when", AM_WHEN, d.when) + '</label><label>D±n일 (전은 음수, 예: -7)<input type="number" name="offset" value="' + esc(d.offset == null ? 0 : d.offset) + '"></label>' +
        '<label>매월 발송일 (일괄일 때)<input type="number" name="day" min="1" max="31" value="' + esc(d.day || 1) + '"></label><label>일괄 대상' + sel("scope", [["this", "이번 달 해당자"], ["next", "다음 달 해당자"]], d.scope || "this") + '</label>' +
        '<label>발송 방식' + sel("mode", [["approve", "승인 후 발송"], ["auto", "자동 발송"]], d.mode) + '</label><label>대상 조건 (태그·내용에 포함된 말)<input name="tagq" value="' + esc(d.tagq || "") + '" placeholder="예: 임신기 · 비우면 전체"></label></form></div>' +
        '<div class="am-pane" data-pane="2" hidden>' + (ros.stale ? '<div class="banner warn" style="font-size:12.5px">' + (ros.last ? "조직도가 " + ros.days + "일 전(" + esc(ros.last.at) + ") 기준입니다." : "조직도를 아직 올리지 않았습니다.") + ' 「상위 직책자 · 같은 팀 · 팀」은 조직도 기준이라, 재직자 현황에서 최신 인원 현황을 먼저 올리세요.</div>' : '') +
        '<div class="ep-h2">받는 사람</div>' + rcpHtml("to", d.rcpt_to, people) + '<div class="ep-h2">참조(CC)</div>' + rcpHtml("cc", d.rcpt_cc, people) +
        '<div class="ep-h2">예시 대상자 기준 실제 주소 <span class="hint" style="font-weight:500">(④ 미리보기에서 대상자를 바꿀 수 있습니다)</span></div><div id="rcpPv" style="font-size:12px"></div></div>' +
        '<div class="am-pane" data-pane="3" hidden><label class="am-subj">제목 <input name="subject" form="amf" value="' + esc(d.subject || "") + '" placeholder="예: [안내] {이름}님 휴직 안내"></label>' +
        '<div class="am-body"><div class="am-body-main">' + editorBar(MAIL_BTNS) + '<div class="doc"><div id="edBody" contenteditable="true" class="am-edbody">' + cleanHtml(amBodyHtml(d)) + '</div></div><textarea id="edHtml" class="ed-html" style="display:none"></textarea></div>' +
        '<aside class="am-vars"><select id="mfSel"><option value="">매뉴얼 양식 불러오는 중…</option></select><div class="ep-h" style="margin-top:10px">값 넣기 <span class="hint" style="font-weight:500">누르면 커서 자리에 들어가고, 대상자마다 바뀝니다</span></div><div id="mvList"></div></aside></div></div>' +
        '<div class="am-pane" data-pane="4" hidden><div class="ep-h2">대상자 <select id="pvWho" style="margin-left:6px;max-width:260px"></select></div><div id="pvR" style="font-size:12.5px;margin:6px 0"></div><div class="am-sub" id="pvS"></div><div class="mail-pv mail-html am-pvbody" id="pvB"></div></div>' +
        '<div class="form-actions">' + (x && can(key, "edit") ? '<button type="button" class="btn danger" id="amDel" style="margin-right:auto">삭제</button>' : '<span style="margin-right:auto"></span>') + '<button type="button" class="btn ghost" id="amPrev">‹ 이전</button><button type="button" class="btn" id="amNext">다음 ›</button><button type="button" class="btn ghost" id="amNo">취소</button><button type="button" class="btn primary" id="amOk">저장</button></div>', "wide am-modal");
      var F = $("#amf", m), st = wireEditor(m, function(){ upd(); }), lastRng = null, body = $("#edBody", m), step = 1, subj = $('[name="subject"]', m);
      function go(n){ step = Math.max(1, Math.min(4, n)); $all("[data-pane]", m).forEach(function(p){ p.hidden = +p.dataset.pane !== step; }); $all("[data-step]", m).forEach(function(b){ b.classList.toggle("on", +b.dataset.step === step); }); $("#amPrev", m).disabled = step === 1; $("#amNext", m).disabled = step === 4; if (step >= 2) upd(); }
      $all("[data-step]", m).forEach(function(b){ b.onclick = function(){ go(+b.dataset.step); }; }); $("#amPrev", m).onclick = function(){ go(step - 1); }; $("#amNext", m).onclick = function(){ go(step + 1); }; go(1);
      document.addEventListener("selectionchange", function(){ var s = window.getSelection(); if (s && s.rangeCount && body.contains(s.getRangeAt(0).startContainer)) lastRng = s.getRangeAt(0).cloneRange(); });
      function insertVar(k){ body.focus(); var s = window.getSelection(); if (lastRng){ s.removeAllRanges(); s.addRange(lastRng); } document.execCommand("insertHTML", false, '<span class="mvar">{' + k + '}</span>&nbsp;'); upd(); }
      function curKind(){ return amKind(F.source.value); }
      function drawVars(){ $("#mvList", m).innerHTML = MailCore.varsFor(curKind()).map(function(v){ return '<button type="button" data-mv="' + esc(v[0]) + '" title="' + esc(v[1]) + (v[4] ? " · 날짜 뒤에 |요일 · |한글 표기 가능 (예: {" + v[0] + "|요일})" : "") + '"><b>{' + esc(v[0]) + '}</b><small>' + esc(v[1]) + '</small></button>'; }).join("");
        $all("[data-mv]", m).forEach(function(b){ b.onmousedown = function(e){ e.preventDefault(); }; b.onclick = function(){ insertVar(b.dataset.mv); }; }); }
      drawVars();
      sb.from("portal_pages").select("id,title,cat,body_html").ilike("body_html", "%<details%").then(function(r){ if (!$("#mfSel", m)) return; S.pages.forEach(function(p){ var y = (r.data || []).filter(function(z){ return z.id === p.id; })[0]; if (y) p.body_html = y.body_html; });
        forms = mailForms(); $("#mfSel", m).innerHTML = '<option value="">' + (forms.length ? "📄 매뉴얼 양식 불러오기…" : "불러올 양식 없음") + '</option>' + forms.map(function(f, i){ return '<option value="' + i + '">' + esc(f.name + " · " + f.page) + '</option>'; }).join(""); });
      $("#mfSel", m).onchange = function(e){ var f = forms[+e.target.value]; e.target.value = ""; if (!f) return; if (body.textContent.trim() && !confirm("「" + f.name + "」 양식으로 본문을 바꿀까요? 지금 본문은 지워집니다.")) return; body.innerHTML = cleanHtml(f.html); upd(); };
      function people2(){ return people; }
      function whoList(){ return amSrcRecs(F.source.value, F.tagq.value).slice().sort(function(a, b){ return String(b.data.start || "").localeCompare(String(a.data.start || "")); }).slice(0, 40); }
      function drawWho(){ var l = whoList(), cur = $("#pvWho", m).value; $("#pvWho", m).innerHTML = (l.length ? l.map(function(y){ return '<option value="' + y.id + '"' + (y.id === cur ? " selected" : "") + '>' + esc(y.data.target + " · " + (y.data.type || "") + " " + (y.data.start || "")) + '</option>'; }).join("") : '') + '<option value="">예시(홍길동)</option>'; }
      var tmr = null;
      function upd(){ clearTimeout(tmr); tmr = setTimeout(function(){ var id = $("#pvWho", m).value, rec = id ? amSrcRecs(F.source.value, "").filter(function(y){ return y.id === id; })[0] : null, r = rec ? rec.data : { target: "홍길동", org: "MS", team: "○○팀", type: "예시", start: todayStr(), end: addDay(todayStr(), 30), email: "" };
        var dd = { rcpt_to: rcpRead($('[data-rcp="to"]', m)), rcpt_cc: rcpRead($('[data-rcp="cc"]', m)) }, to = amRcpt(dd, r, people, "to"), cc = amRcpt(dd, r, people, "cc");
        var rc = '<b>받는 사람</b> ' + (rcpSummary(to) || '<span class="badge warn">없음</span>') + (cc.list.length || cc.missing.length ? '<br><b>참조</b> ' + rcpSummary(cc) : '');
        $("#pvR", m).innerHTML = rc; $("#rcpPv", m).innerHTML = '<div class="hint" style="margin-bottom:4px">예시 대상자: ' + esc(r.target + (r.team ? " (" + [r.org, r.team].filter(Boolean).join(" ") + ")" : "")) + '</div>' + rc;
        $("#pvS", m).textContent = "제목: " + MailCore.fill(subj.value, r, amCtx()); $("#pvB", m).innerHTML = cleanHtml(MailCore.fill(st.getHtml(), r, amCtx(), { html: true, mark: true })); }, 200); }
      rcpWire($('[data-rcp="to"]', m), people2(), upd); rcpWire($('[data-rcp="cc"]', m), people2(), upd);
      F.addEventListener("input", upd); subj.addEventListener("input", upd); F.addEventListener("change", function(e){ if (e.target.name === "source" || e.target.name === "tagq"){ drawWho(); drawVars(); } upd(); }); $("#pvWho", m).onchange = upd;
      drawWho(); upd();
      $("#amNo", m).onclick = function(){ if (st.dirty && !confirm("저장하지 않고 닫을까요?")) return; closeModal(); };
      if ($("#amDel", m)) $("#amDel", m).onclick = async function(){ if (!confirm("이 규칙을 삭제할까요?")) return; var r = await sb.from("portal_records").delete().eq("id", x.id).select("id"); if (r.error || !r.data || !r.data.length){ alert("삭제하지 못했습니다: " + errMsg(r)); return; } S.recs[key] = all.filter(function(y){ return y.id !== x.id; }); logChange(key, "delete", x.data.target, x.data, {}); closeModal(); rer(); };
      $("#amOk", m).onclick = async function(){
        var fd = new FormData(F), data = Object.assign({}, d);
        ["target", "source", "event", "when", "scope", "mode", "tagq", "subject"].forEach(function(k){ data[k] = String(fd.get(k) || "").trim(); });
        if (!data.target || !data.subject){ alert("규칙 이름과 제목을 넣으세요."); return; }
        data.offset = +fd.get("offset") || 0; data.day = Math.max(1, Math.min(31, +fd.get("day") || 1)); data.list = "rule";
        data.rcpt_to = rcpRead($('[data-rcp="to"]', m)); data.rcpt_cc = rcpRead($('[data-rcp="cc"]', m)); data.body_html = st.getHtml(); data.body = MailCore.htmlToText(data.body_html); delete data.to; delete data.cc;
        if (MailCore.specEmpty(data.rcpt_to)){ alert("받는 사람을 한 명 이상 정하세요."); return; }
        var amB = x ? x.data : {}, ok = x ? await save(x, data) : await add(data);
        if (ok){ logChange(key, x ? "rule-edit" : "rule-add", data.target, amB, data); closeModal(); toast("저장했습니다."); rer(); }
      };
    }
  }
  async function renderWorktypes(c, tab){
    var host = $("#cm"), key = "att.worktypes", def = REC_DEF[tab], f = wtFilter[tab];
    try { await loadRecs("att", "worktypes"); } catch(err){ host.innerHTML = '<div class="banner danger">불러오지 못했습니다: ' + esc(err.message) + '</div>'; return; }
    if (!$("#cm")) return;
    issReset(); if (!linkReady()){ loadLinked().then(function(){ if ($("#wtTbl")) renderWorktypes(c, tab); }); }
    var all = S.recs[key].filter(function(x){ return (x.data.list || "worktype") === def.list; });
    var w = can(key, "write"), rounds = tab === "worktypes" ? shortRounds(all) : {}, issOn = tab === "worktypes";
    if (!f.st) f.st = "all";
    var stCnt = { all: all.length }; all.forEach(function(x){ var s0 = wtStatus(x.data); stCnt[s0] = (stCnt[s0] || 0) + 1; });
    function stOk(d){ var s0 = wtStatus(d); return f.st === "all" || (f.st === "active" ? s0 === "적용 중" || s0 === "예정" : s0 === f.st); }
    var byType = {}, byTypeAll = {};
    all.forEach(function(x){ var on = wtStatus(x.data) !== "종료"; wtTypes(x.data).forEach(function(t){ byTypeAll[t] = (byTypeAll[t] || 0) + 1; if (on) byType[t] = (byType[t] || 0) + 1; }); });
    var orgs = []; all.forEach(function(x){ var o = wtOrg(x.data); if (o && orgs.indexOf(o) < 0) orgs.push(o); }); orgs.sort();
    var teams = []; all.forEach(function(x){ var t = wtTeam(x.data); if (t && (!f.org || wtOrg(x.data) === f.org) && teams.indexOf(t) < 0) teams.push(t); }); teams.sort();
    if (f.team && teams.indexOf(f.team) < 0) f.team = "";
    host.innerHTML = wtNav(tab) +
      '<div class="hint" style="font-size:12.5px;margin:-4px 0 12px">' + (tab === "worktypes" ? "기본 근무형태(선택적 근로시간제)와 다르게 근무하는 인원입니다. 근무제(선택적 근로시간제 1주 소정근로시간 · 고정근무제 요일별 출퇴근 시각)와 「출퇴근 체크 예외자」는 근태 위반자 관리 › 자동 필터링에서 적용 기간이 겹치는 날의 판단 기준으로 쓰입니다. 근로시간 단축을 여러 번 쓴 사람은 한 줄로 묶이고 ▸를 누르면 이전 사용 내역이 펼쳐집니다." : "개인·조직별로 근태 기준과 다르게 처리한 예외 이력입니다.") + ' 행을 누르면 세부 내용이 열립니다.</div>' +
      '<div class="mini-stats">' + def.fields[0][3].map(function(t){ return '<button class="ms ms-btn' + (f.type === t ? " on" : "") + '" data-ft="' + esc(t) + '">' + esc(t) + '<b>' + (byType[t] || 0) + '</b><small class="hint" style="display:block;font-size:10.5px;font-weight:500">적용 중 · 전체 ' + (byTypeAll[t] || 0) + '</small></button>'; }).join("") + (issOn && linkReady() ? issueBtn(issueCount(key, all), f.iss) : '') + '</div>' +
      '<div class="rec-tools"><select id="fOrg"><option value="">전체 소속</option>' + orgs.map(function(o){ return '<option' + (o === f.org ? " selected" : "") + '>' + esc(o) + '</option>'; }).join("") + '</select>' +
      '<select id="fTeam"><option value="">전체 팀</option>' + teams.map(function(t){ return '<option' + (t === f.team ? " selected" : "") + '>' + esc(t) + '</option>'; }).join("") + '</select>' +
      '<input type="search" id="fT" placeholder="이름·소속·팀·내용 검색" value="' + esc(f.q) + '"><select id="fSt" title="상태">' + [["all", "전체 상태"], ["active", "적용 중 + 예정"], ["적용 중", "적용 중"], ["예정", "예정"], ["종료", "종료"], ["입사 전", "입사 전(타사)"]].filter(function(o){ return o[0] === "all" || o[0] === "active" || stCnt[o[0]] || f.st === o[0]; }).map(function(o){
        var n = o[0] === "active" ? (stCnt["적용 중"] || 0) + (stCnt["예정"] || 0) : stCnt[o[0]] || 0; return '<option value="' + esc(o[0]) + '"' + (f.st === o[0] ? " selected" : "") + '>' + o[1] + ' (' + n + ')</option>'; }).join("") + '</select>' +
      (issOn && f.iss ? issueLvSel(f, issueCount(key, all)) : '') + '<span class="grow"></span>' +
      '<span class="hint" id="wtCnt" style="font-size:12px"></span><button class="btn sm" id="rCsv">CSV 내려받기</button>' + (w ? '<button class="btn sm primary" id="rAdd">+ ' + esc(def.noun) + ' 추가</button>' : '') + '</div>' +
      '<div id="wtTbl"></div>';
    function stBadge(d){ var s = wtStatus(d); return '<span class="badge ' + (s === "종료" ? "neutral" : s === "예정" ? "warn" : "good") + '">' + s + '</span>' + rtTag(d); }
    var cols = tab === "worktypes"
      ? [["구분", function(d){ return typeBadges(d); }], ["이름", function(d){ return '<b>' + esc(d.target || "") + '</b>' + orgChangedBadge(nm(d)); }], ["소속", function(d){ return esc(wtOrg(d)); }], ["팀", function(d){ return esc(wtTeam(d)); }],
         ["사용 회차", function(d, x){ var r = rounds[x.id]; return r ? '<span class="round">' + r.n + '회차</span>' + (r.total > 1 ? ' <span class="hint" style="font-size:11px">/ 총 ' + r.total + '회</span>' : '') : ''; }],
         ["적용기간", function(d){ return esc((d.start || "") + (d.start || d.end ? " ~ " : "") + (d.end || "")); }], ["근무제·소정근로", function(d){ var fx = wtScheme(d) === "고정근무제" && schedObj(d.sched); return fx ? '<span class="badge warn">고정</span> <span style="font-size:12px">' + esc(schedText(d.sched)) + '</span>' : (d.weekly_hours ? esc(d.weekly_hours) + "시간" : ""); }],
         ["태그", function(d){ return esc(d.tags || ""); }], ["상태", function(d){ return stBadge(d); }]].concat(f.iss ? [["이상 사유", function(d, x){ return issueBadges(recIssues(key, x)); }]] : [])
      : [["구분", function(d){ return typeBadges(d); }], ["대상", function(d){ return '<b>' + esc(d.target || "") + '</b>'; }], ["소속", function(d){ return esc(wtOrg(d)); }], ["팀", function(d){ return esc(wtTeam(d)); }],
         ["적용일", function(d){ var en = exEnd(d); return esc((d.start || "") + (en ? " ~ " + en : "")) + (en && !d.end ? ' <small class="hint" title="세부 내용에 적힌 기간에서 읽음">(내용 기준)</small>' : ''); }], ["태그", function(d){ return esc(d.tags || ""); }], ["상태", function(d){ return stBadge(d); }]];
    var list = [];
    function rer(){ renderWorktypes(c, tab); }
    // only the table is redrawn while typing, so the search box keeps focus (한글 입력 유지)
    function drawTable(){
      var q = f.q.trim(), types = def.fields[0][3];
      function firstIdx(d){ var l = wtTypes(d); var m = 99; l.forEach(function(t){ var i = types.indexOf(t); if (i >= 0 && i < m) m = i; }); return m; }
      list = all.filter(function(x){ var d = x.data; return stOk(d) && (!issOn || issueMatch(key, x, f)) && (!f.type || wtHas(d, f.type)) && (!f.org || wtOrg(d) === f.org) && (!f.team || wtTeam(d) === f.team) &&
        (!q || [d.target, d.org, d.team, d.dept, d.content, d.basis, d.tags, d.type].join(" ").indexOf(q) >= 0); });
      // 단축근무: 같은 이름은 최근 기록 한 줄로 묶고 나머지는 펼침 행으로
      var groups = {}, shown = [];
      list.forEach(function(x){ var r = rounds[x.id]; if (r){ (groups[r.key] = groups[r.key] || []).push(x); } else shown.push({ x: x, kids: [] }); });
      Object.keys(groups).forEach(function(k){
        var g = groups[k].sort(function(a, b){ return String(b.data.start || "").localeCompare(String(a.data.start || "")); });
        shown.push({ x: g[0], kids: g.slice(1) });
      });
      shown.sort(function(a, b){ var A = a.x.data, B = b.x.data; return firstIdx(A) - firstIdx(B) || (wtStatus(A) === "종료") - (wtStatus(B) === "종료") || String(B.start || "").localeCompare(String(A.start || "")) || String(A.target).localeCompare(String(B.target)); });
      function tr(x, extra, child){
        return '<tr class="clk' + (wtStatus(x.data) === "종료" ? " ended" : "") + (child ? " kid" : "") + '" data-rid="' + x.id + '" tabindex="0"' + (child && !wtOpen[child] ? ' hidden' : '') + (child ? ' data-kid="' + esc(child) + '"' : '') + '>' +
          cols.map(function(c2, i){ return '<td>' + (i === 1 && extra ? extra : '') + (i === 1 && child ? '<span class="kid-mark">└</span>' : '') + c2[1](x.data, x) + '</td>'; }).join("") + '</tr>';
      }
      var rowsHtml = shown.map(function(s){
        var k = rounds[s.x.id] && rounds[s.x.id].key;
        var tog = s.kids.length ? '<button class="tog" data-tog="' + esc(k) + '" title="이전 사용 내역 ' + s.kids.length + '건 ' + (wtOpen[k] ? "접기" : "펼치기") + '">' + (wtOpen[k] ? "▾" : "▸") + '</button>' : (tab === "worktypes" ? '<span class="tog-sp"></span>' : '');
        return tr(s.x, tog) + s.kids.map(function(x){ return tr(x, '<span class="tog-sp"></span>', k); }).join("");
      }).join("");
      $("#wtCnt").textContent = list.length + "건" + (Object.keys(groups).length ? " · 단축근무 " + Object.keys(groups).length + "명" : "");
      $("#wtTbl").innerHTML = '<div class="tbl-box"><table class="rec compact wt-tbl"><thead><tr>' + cols.map(function(c2){ return '<th>' + c2[0] + '</th>'; }).join("") + '</tr></thead><tbody>' +
        (shown.length ? rowsHtml : '<tr><td colspan="' + cols.length + '" class="hint" style="padding:18px">해당하는 항목이 없습니다.</td></tr>') + '</tbody></table></div>';
      $all("#wtTbl [data-tog]").forEach(function(b){ b.onclick = function(e){ e.stopPropagation(); var k = b.dataset.tog; wtOpen[k] = !wtOpen[k];
        $all('#wtTbl tr[data-kid]').forEach(function(r){ if (r.dataset.kid === k) r.hidden = !wtOpen[k]; }); b.textContent = wtOpen[k] ? "▾" : "▸"; }; });
      $all("#wtTbl tr[data-rid]").forEach(function(row){
        function open(){ wtDetail(c, tab, S.recs[key].filter(function(x){ return x.id === row.dataset.rid; })[0], rer); }
        row.onclick = open; row.onkeydown = function(e){ if (e.key === "Enter") open(); };
      });
    }
    drawTable();
    $all("[data-ft]", host).forEach(function(b){ b.onclick = function(){ f.type = f.type === b.dataset.ft ? "" : b.dataset.ft; rer(); }; });
    $("#fSt").onchange = function(e){ f.st = e.target.value; drawTable(); };
    $all("[data-fiss]", host).forEach(function(b){ b.onclick = function(){ f.iss = !f.iss; rer(); }; });
    if ($("#fIssLv")) $("#fIssLv").onchange = function(e){ f.issLv = e.target.value; drawTable(); };
    $("#fOrg").onchange = function(e){ f.org = e.target.value; f.team = ""; rer(); };
    $("#fTeam").onchange = function(e){ f.team = e.target.value; drawTable(); };
    $("#fT").addEventListener("input", function(e){ f.q = e.target.value; drawTable(); });
    $("#rCsv").onclick = function(){ downloadCsv(def.title, def.fields.map(function(f2){ return [f2[1], function(x){ return f2[0] === "org" ? wtOrg(x.data) : f2[0] === "team" ? wtTeam(x.data) : x.data[f2[0]]; }]; }).concat([["사용 회차", function(x){ var r = rounds[x.id]; return r ? r.n + "/" + r.total : ""; }], ["상태", function(x){ return wtStatus(x.data); }]]).concat(issOn ? [["이상 사유", function(x){ return recIssues(key, x).map(function(i){ return issueCat(i.t) + ": " + i.t; }).join(" / "); }]] : []), list); };
    if ($("#rAdd")) $("#rAdd").onclick = function(){ openRecord(c, tab, null, rer); };
  }
  function wtDetail(c, tab, x, after){
    var def = REC_DEF[tab], d = x.data, key = "att.worktypes";
    var canEd = can(key, "edit") || (can(key, "write") && String(x.created_by || "").toLowerCase() === me.email);
    var r = tab === "worktypes" ? shortRounds(S.recs[key])[x.id] : null;
    var hist = r && r.total > 1 ? '<h4 style="margin:14px 0 6px;font-size:13px">' + esc(r.reason) + ' 근로시간 단축 사용 내역 (총 ' + r.total + '회) <span class="hint" style="font-weight:400">· 같은 사유끼리만 셉니다</span></h4><div class="tbl-box"><table class="rec compact"><thead><tr><th>회차</th><th>적용기간</th><th>단축</th><th>1주 소정근로시간</th><th>상태</th><th>문서</th></tr></thead><tbody>' +
      r.list.map(function(y, i){ var e = y.data; var m = /1일 (\d+(?:\.\d+)?)시간 단축/.exec(e.content || ""); return '<tr class="' + (y.id === x.id ? "cur" : "") + '"><td><b>' + (i + 1) + '회차</b></td><td>' + esc((e.start || "") + " ~ " + (e.end || "")) + '</td><td>' + esc((e.tags || "").replace(" 근로시간 단축", "")) + (m ? " · 1일 " + m[1] + "h" : "") + '</td><td>' + (e.weekly_hours ? esc(e.weekly_hours) + "시간" : "") + '</td><td>' + esc(wtStatus(e)) + '</td><td style="font-size:12px">' + esc(e.basis || "") + '</td></tr>'; }).join("") + '</tbody></table></div>' : '';
    var m = showModal('<div style="display:flex;justify-content:space-between;gap:10px"><div>' + typeBadges(d) + ' <span class="badge ' + (wtStatus(d) === "종료" ? "neutral" : "good") + '">' + wtStatus(d) + '</span>' + rtTag(d) + (r ? ' <span class="badge neutral">' + r.n + '회차' + (r.total > 1 ? ' / 총 ' + r.total + '회' : '') + '</span>' : '') + '<h3 style="font-size:18px;margin-top:6px">' + esc(d.target || "") + '</h3><div class="hint" style="font-size:12.5px">' + esc([wtOrg(d), wtTeam(d)].filter(Boolean).join(" · ")) + '</div></div><button class="btn sm ghost" id="dx">닫기 ✕</button></div>' +
      '<div class="kv" style="margin-top:12px">' + def.fields.filter(function(f){ return ["type", "target", "org", "team", "content"].indexOf(f[0]) < 0 && !(WT_CHILD_F.indexOf(f[0]) >= 0 && !d[f[0]]); }).map(function(f){ var v = d[f[0]]; return '<div class="row"><span class="hint">' + f[1] + '</span><span>' + (v == null || v === "" ? '<span class="hint">-</span>' : (f[0] === "sched" ? esc(schedText(v)) : esc(v) + (f[0] === "weekly_hours" ? "시간" : ""))) + '</span></div>'; }).join("") +
      (d.op_flag ? '<div class="row"><span class="hint">운영여부(원본)</span><span>' + esc(d.op_flag) + '</span></div>' : '') + '</div>' +
      '<h4 style="margin:14px 0 6px;font-size:13px">세부 내용</h4><div class="wraptext" style="font-size:13.5px;line-height:1.65;background:var(--paper-0);border-radius:10px;padding:12px 14px">' + (d.content ? esc(d.content) : '<span class="hint">-</span>') + '</div>' + hist + (tab === "worktypes" && wtHas(d, SHORT_T) ? shortDeadlineCard(d) + (/육아기|임신기/.test(shortReason(d)) ? childCards(nm(d), d, "att.worktypes") : "") : "") + (tab === "worktypes" ? orgHistHtml(nm(d)) + linkedHtml(nm(d), recType("att.worktypes", d), x.id) : "") +
      '<div class="modal-actions" style="margin-top:14px"><span class="hint" style="font-size:11.5px;margin-right:auto">' + esc(x.updated_by || x.created_by || "") + ' · ' + esc(String(x.updated_at || x.created_at || "").slice(0, 10)) + '</span>' + (canEd ? '<button class="btn primary" id="dEd">수정</button>' : '') + '</div>', (r && r.total > 1) || (tab === "worktypes" && linkGroupOf(recType("att.worktypes", d))) ? "wide" : "mid");
    $("#dx", m).onclick = closeModal;
    if (tab === "worktypes"){ wireLinked(m, x.id, after); ensureLinked(m, function(){ wtDetail(c, tab, x, after); }); }
    function reopenW(){ after(); if ((S.recs[key] || []).indexOf(x) >= 0) wtDetail(c, tab, x, after); }
    if ($("#dEd", m)) $("#dEd", m).onclick = function(){ openRecord(c, tab, x, reopenW); };
    wirePriorBtns(m, d, reopenW);
  }

  /* =====================================================================
     근태 위반자 관리: 대시보드 / 자동 필터링 / 원본 데이터 / 조치 대상 목록 / 메일 발송
     (그룹웨어가 바뀌면 열 매핑·기준값만 다시 맞추면 되도록 설정은 DB에 보관)
     ===================================================================== */
  var VIOL_TABS = [["dash", "대시보드"], ["filter", "자동 필터링"], ["hist", "저장 이력"], ["targets", "조치 대상 목록"], ["cumul", "누적 대상자"], ["mail", "메일 발송"], ["raw", "원본 데이터"]];
  var BUCKET = "portal-files";
  var ATT = { loaded: false, months: [], settings: {}, mails: [] };
  var violQ = "", violSite = "", dashYear = null, dashSite = "";
  var DEF_PARAMS = { workdays: "", minHours: "", maxHours: "", lateTime: "10:00", stdRest: 60, excludeLeaveHours: 6, holidays: "", workDayValues: "", excludeAlways: "", excludeMonth: "" };
  var FIELDS1 = [
    ["name", "성명", true, ["성명", "이름", "name"]], ["loginId", "로그인 아이디·이메일 (메일 발송용)", false, ["로그인 아이디", "로그인아이디", "아이디", "이메일", "email"]],
    ["dept", "부서", false, ["부서", "조직", "팀"]], ["date", "근무일", true, ["기준일", "근무일", "일자", "날짜", "date"]], ["dayType", "근무일구분", false, ["근무일구분"]],
    ["checkin", "출근시각", true, ["출근"]], ["checkout", "퇴근시각", true, ["퇴근"]], ["leave", "연차·부재 시간", false, ["부재", "연차", "휴가"]], ["rest", "휴게시간", false, ["휴게"]]
  ];
  var FIELDS2 = [["name", "성명", true, ["성명", "이름", "name"]], ["actual", "실근로시간·합계", true, ["실근로", "합계", "근로시간"]]];
  var F = { year: null, month: null, site: "", files: {}, result: null, ex: {}, restSelf: {}, savedId: null };

  function setting(k, dflt){ return ATT.settings[k] !== undefined ? ATT.settings[k] : dflt; }
  async function saveSetting(k, v){
    var r = await sb.from("portal_att_settings").upsert({ key: k, value: v, updated_by: me.email, updated_at: new Date().toISOString() }).select("key");
    if (r.error){ alert("설정을 저장하지 못했습니다: " + r.error.message); return false; }
    ATT.settings[k] = v; return true;
  }
  function sites(){ return setting("sites", ["(주)커넥트웨이브", "몰테일 한국법인"]); }
  async function loadAtt(force){
    if (ATT.loaded && !force) return;
    var r = await Promise.all([sb.from("portal_att_months").select("*").order("year").order("month"), sb.from("portal_att_settings").select("*"), sb.from("portal_att_mails").select("*").order("created_at"), loadRecs("att", "violations").catch(function(){ return []; }), loadRecs("att", "worktypes").catch(function(){ return []; }), loadStaff(), loadRecs("absence", "status").catch(function(){ return []; }), loadRecs("leave", "status").catch(function(){ return []; })]);
    if (r[0].error) throw r[0].error;
    ATT.months = r[0].data || []; ATT.settings = {}; (r[1].data || []).forEach(function(s){ ATT.settings[s.key] = s.value; }); ATT.mails = r[2].data || [];
    ATT.loaded = true;
  }
  async function renderViol(c, sub){
    if (!VIOL_TABS.some(function(t){ return t[0] === sub; })) sub = "dash";
    var host = $("#cm");
    host.innerHTML = '<nav class="subtabs">' + VIOL_TABS.map(function(t){ return '<a href="#/c/att/violations/' + t[0] + '" class="' + (t[0] === sub ? "on" : "") + '">' + t[1] + '</a>'; }).join("") + '</nav><div id="vb"><p class="hint">불러오는 중…</p></div>';
    try { await loadAtt(); } catch(err){ $("#vb").innerHTML = '<div class="banner danger">불러오지 못했습니다: ' + esc(err.message) + '<br>포털 DB 설정(근태 위반자 관리 테이블)이 아직 적용되지 않았을 수 있습니다.</div>'; return; }
    if (!$("#vb")) return;
    if (!violQ){
      var dq = ATT.months.map(function(m){ return quarterOf(m.year, m.month); }).concat((S.recs["att.violations"] || []).map(function(x){ return x.data.quarter; })).filter(Boolean).sort();
      violQ = dq[dq.length - 1] || curQuarter();
    }
    ({ dash: vDash, filter: vFilter, hist: vHist, raw: vRaw, targets: vTargets, cumul: vCumul, mail: vMail })[sub](c);
  }
  function allQuarters(){
    var s = {}; ATT.months.forEach(function(m){ s[quarterOf(m.year, m.month)] = 1; });
    (S.recs["att.violations"] || []).forEach(function(x){ if (x.data.quarter) s[x.data.quarter] = 1; });
    s[curQuarter()] = 1;
    return Object.keys(s).sort().reverse();
  }
  function monthsOf(site){ return ATT.months.filter(function(m){ return !site || m.site === site; }); }
  function live(rows){ return (rows || []).filter(function(r){ return !r.ex; }); }

  /* ---------- parsing (규칙은 기존 근태 기록 관리 페이지와 동일) ---------- */
  function xSerial(v){ var d = new Date(Math.round((v - 25569) * 86400) * 1000); return d; }
  function pDate(v){
    if (v === undefined || v === null || v === "") return null;
    if (typeof v === "number"){ var d = xSerial(v); return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); }
    var s = String(v).trim(), m = s.match(/(\d{4})[.\-\/](\d{1,2})[.\-\/](\d{1,2})/);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
    m = s.match(/^(\d{4})(\d{2})(\d{2})/); if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
    return null;
  }
  function pTime(v){
    if (v === undefined || v === null || v === "") return null;
    if (typeof v === "number"){ var f = v - Math.floor(v); return Math.round(f * 1440); }
    var m = String(v).match(/(\d{1,2}):(\d{2})/); return m ? (+m[1]) * 60 + (+m[2]) : null;
  }
  function pMin(v){
    if (v === undefined || v === null || v === "") return null;
    if (typeof v === "number") return v > 12 ? Math.round(v) : Math.round(v * 60);
    var s = String(v).trim(), m = s.match(/(\d{1,2}):(\d{2})/); if (m) return (+m[1]) * 60 + (+m[2]);
    var n = s.match(/(\d+(\.\d+)?)/); if (n) return s.indexOf("시간") >= 0 ? Math.round(parseFloat(n[1]) * 60) : Math.round(parseFloat(n[1]));
    return null;
  }
  function pHours(v){
    if (v === undefined || v === null || v === "") return 0;
    if (typeof v === "number") return v;
    var s = String(v).trim(), m = s.match(/^(\d{1,4}):(\d{2})(?::(\d{2}))?$/);
    if (m) return (+m[1]) + (+m[2]) / 60 + (m[3] ? (+m[3]) / 3600 : 0);
    var n = parseFloat(s.replace(/,/g, "")); return isNaN(n) ? 0 : n;
  }
  function hhmm(min){ if (min == null) return "-"; return pad(Math.floor(min / 60)) + ":" + pad(min % 60); }
  function fmtD(d){ return ymd(d) + "(" + DOW[d.getDay()] + ")"; }
  function guess(headers, fields, saved){
    var map = {};
    fields.forEach(function(f){
      if (saved && saved[f[0]] && headers.indexOf(saved[f[0]]) >= 0){ map[f[0]] = saved[f[0]]; return; }
      map[f[0]] = headers.filter(function(h){ return f[3].some(function(g){ return String(h).toLowerCase().indexOf(g.toLowerCase()) >= 0; }); })[0] || "";
    });
    return map;
  }
  function weekdaysIn(y, mo){ var n = 0, d = new Date(y, mo - 1, 1); while (d.getMonth() === mo - 1){ if (d.getDay() >= 1 && d.getDay() <= 5) n++; d.setDate(d.getDate() + 1); } return n; }
  function splitList(t){ return String(t || "").split(/[,\n]/).map(function(s){ return s.trim(); }).filter(Boolean); }

  /* v38: 자동 필터링 — 근태 기록 관리 페이지와 같은 규칙 + 인원 현황·휴직·휴가·근무형태 연동 */
  var KR_HOL = {
    "2024-01-01": "신정", "2024-02-09": "설날 연휴", "2024-02-10": "설날", "2024-02-11": "설날 연휴", "2024-02-12": "설날 대체공휴일", "2024-03-01": "삼일절", "2024-04-10": "국회의원선거일",
    "2024-05-05": "어린이날", "2024-05-06": "어린이날 대체공휴일", "2024-05-15": "부처님오신날", "2024-06-06": "현충일", "2024-08-15": "광복절", "2024-09-16": "추석 연휴", "2024-09-17": "추석",
    "2024-09-18": "추석 연휴", "2024-10-01": "임시공휴일(국군의 날)", "2024-10-03": "개천절", "2024-10-09": "한글날", "2024-12-25": "성탄절",
    "2025-01-01": "신정", "2025-01-28": "설날 연휴", "2025-01-29": "설날", "2025-01-30": "설날 연휴", "2025-03-01": "삼일절", "2025-03-03": "삼일절 대체공휴일", "2025-05-05": "어린이날·부처님오신날",
    "2025-05-06": "대체공휴일", "2025-06-03": "대통령선거일", "2025-06-06": "현충일", "2025-08-15": "광복절", "2025-10-03": "개천절", "2025-10-05": "추석 연휴", "2025-10-06": "추석",
    "2025-10-07": "추석 연휴", "2025-10-08": "추석 대체공휴일", "2025-10-09": "한글날", "2025-12-25": "성탄절",
    "2026-01-01": "신정", "2026-02-16": "설날 연휴", "2026-02-17": "설날", "2026-02-18": "설날 연휴", "2026-03-01": "삼일절", "2026-03-02": "삼일절 대체공휴일", "2026-05-05": "어린이날",
    "2026-05-24": "부처님오신날", "2026-05-25": "부처님오신날 대체공휴일", "2026-06-03": "지방선거일", "2026-06-06": "현충일", "2026-08-15": "광복절", "2026-08-17": "광복절 대체공휴일",
    "2026-09-24": "추석 연휴", "2026-09-25": "추석", "2026-09-26": "추석 연휴(확인 필요)", "2026-10-03": "개천절", "2026-10-05": "개천절 대체공휴일", "2026-10-09": "한글날", "2026-12-25": "성탄절",
    "2027-01-01": "신정(확인 필요)", "2027-02-05": "설날 연휴(확인 필요)", "2027-02-06": "설날(확인 필요)", "2027-02-07": "설날 연휴(확인 필요)", "2027-02-08": "설날 대체공휴일(확인 필요)", "2027-02-09": "설날 대체공휴일(확인 필요)",
    "2027-03-01": "삼일절(확인 필요)", "2027-05-05": "어린이날(확인 필요)", "2027-05-13": "부처님오신날(확인 필요)", "2027-06-06": "현충일(확인 필요)", "2027-08-15": "광복절(확인 필요)", "2027-08-16": "광복절 대체공휴일(확인 필요)",
    "2027-09-14": "추석 연휴(확인 필요)", "2027-09-15": "추석(확인 필요)", "2027-09-16": "추석 연휴(확인 필요)", "2027-10-03": "개천절(확인 필요)", "2027-10-04": "개천절 대체공휴일(확인 필요)", "2027-10-09": "한글날(확인 필요)",
    "2027-10-11": "한글날 대체공휴일(확인 필요)", "2027-12-25": "성탄절(확인 필요)", "2027-12-27": "성탄절 대체공휴일(확인 필요)"
  };
  var HOL = {};
  async function loadHol(y){
    if (HOL[y]) return HOL[y];
    var map = null;
    try { var r = await fetch("https://holidays.hyunbin.page/" + y + ".json", { cache: "no-cache" }); if (r.ok){ var j = await r.json(); map = {}; Object.keys(j).forEach(function(k){ if (/^\d{4}-\d{2}-\d{2}$/.test(k)) map[k] = [].concat(j[k]).join("·"); }); } } catch(e){ map = null; }
    if (!map || !Object.keys(map).length){ try { var r2 = await fetch("https://date.nager.at/api/v3/PublicHolidays/" + y + "/KR"); if (r2.ok){ var j2 = await r2.json(); map = {}; (j2 || []).forEach(function(h){ if (h && h.date) map[h.date] = h.localName || h.name || "공휴일"; }); } } catch(e){ map = null; } }
    var saved = setting("hol_" + y, null);
    if (map && Object.keys(map).length){ if (can("att.violations", "write") && JSON.stringify(saved) !== JSON.stringify(map)) saveSetting("hol_" + y, map); HOL[y] = { map: map, src: "한국 공휴일 공개 목록(대체·임시공휴일 포함, 매년 자동)" }; }
    else if (saved && Object.keys(saved).length) HOL[y] = { map: saved, src: "포털에 저장해 둔 목록(온라인 조회 실패)" };
    else { var b = {}; Object.keys(KR_HOL).forEach(function(k){ if (k.slice(0, 4) === String(y)) b[k] = KR_HOL[k]; }); HOL[y] = { map: b, src: "내장 목록(온라인 조회 실패 · 확인 필요)" }; }
    return HOL[y];
  }
  function holText(y, mo){ var p = y + "-" + pad(mo); if (HOL[y]){ var M = HOL[y].map; return Object.keys(M).sort().filter(function(k){ return k.slice(0, 7) === p; }).map(function(k){ return k + " (" + M[k] + ")"; }).join(", "); } return Object.keys(KR_HOL).filter(function(k){ return k.slice(0, 7) === p; }).map(function(k){ return k + " (" + KR_HOL[k] + ")"; }).join(", "); }
  function holSet(t){ var s = {}; String(t || "").replace(/(\d{4})-(\d{2})-(\d{2})/g, function(m){ s[m] = 1; return m; }); return s; }
  function attBase(p, y, mo){ p = p || {}; var auto = workdaysIn(y, mo, holSet(p.holidays)), wd = +p.workdays > 0 ? +p.workdays : auto;
    var mn = +p.minHours > 0 ? +p.minHours : wd * 8, mx = +p.maxHours > 0 ? +p.maxHours : wd * 8 + 10;
    return { wd: wd, wdAuto: !(+p.workdays > 0), autoWd: auto, min: mn, max: mx, minAuto: !(+p.minHours > 0), maxAuto: !(+p.maxHours > 0) }; }
  function workdaysIn(y, mo, hs){ var n = 0, d = new Date(y, mo - 1, 1); while (d.getMonth() === mo - 1){ if (d.getDay() >= 1 && d.getDay() <= 5 && !hs[ymd(d)]) n++; d.setDate(d.getDate() + 1); } return n; }
  // 시간(소수) → 144:40
  function hhm(h){ if (h == null || h === "") return ""; var t = Math.round((+h || 0) * 60), s = t < 0 ? "-" : ""; t = Math.abs(t); return s + pad(Math.floor(t / 60)) + ":" + pad(t % 60); }
  function r2(v){ return Math.round(v * 100) / 100; }
  // 근무형태(고정근무제) 요일별 시각
  var WT_SCHEMES = ["선택적 근로시간제", "고정근무제"];
  function schedObj(v){ if (!v) return null; if (typeof v === "string"){ try { v = JSON.parse(v); } catch(e){ return null; } } return v && v.days && Object.keys(v.days).length ? v : null; }
  function schedDayMin(s, dow){ var t = s && s.days[dow]; if (!t) return null; var a = pTime(t[0]), b = pTime(t[1]); if (a == null || b == null) return null; var w = b - a; if (w < 0) w += 1440; return { cin: a, cout: b, work: Math.max(0, w - (s.rest == null ? 60 : +s.rest)) }; }
  function schedText(v){ var s = schedObj(v); if (!s) return ""; var g = {}; [1, 2, 3, 4, 5, 6, 0].forEach(function(dw){ var t = s.days[dw]; if (!t) return; var k = t[0] + "~" + t[1]; (g[k] = g[k] || []).push(DOW[dw]); });
    return Object.keys(g).map(function(k){ return g[k].join("·") + " " + k; }).join(", ") + " · 휴게 " + (s.rest == null ? 60 : s.rest) + "분"; }
  function schedWeekly(v){ var s = schedObj(v); if (!s) return 0; var t = 0; [0, 1, 2, 3, 4, 5, 6].forEach(function(dw){ var x = schedDayMin(s, dw); if (x) t += x.work; }); return r2(t / 60); }
  function wtScheme(d){ return d.scheme || (schedObj(d.sched) ? "고정근무제" : "선택적 근로시간제"); }
  function wtBasisText(d){ if (wtScheme(d) === "고정근무제" && schedObj(d.sched)) return "고정근무 " + schedText(d.sched); return d.weekly_hours && +d.weekly_hours !== 40 ? "선택적 주" + d.weekly_hours + "h" : ""; }

  // 사람·날짜 → 근무형태/인원 현황/휴직·휴가
  function attCtx(y, mo, roster){
    var mS = new Date(y, mo - 1, 1), mE = new Date(y, mo, 0), C = { byName: {}, byMail: {}, wt: {}, abs: {}, spouse: {}, lv: {} };
    (roster ? roster.map(function(d){ return { data: d }; }) : staffRecs()).forEach(function(x){ var d = x.data, nm = String(d.target || "").trim(); if (!nm) return;
      if (!C.byName[nm] || (C.byName[nm].inactive && !d.inactive)) C.byName[nm] = d; if (d.email) C.byMail[String(d.email).toLowerCase()] = d; });
    function inMonth(d){ var s = d.start ? parseD(d.start) : null, e = d.end ? parseD(d.end) : null; return !(s && s > mE) && !(e && e < mS); }
    (S.recs["att.worktypes"] || []).forEach(function(x){ var d = x.data; if ((d.list || "worktype") !== "worktype" || !d.target || (d.ended && !d.end) || !inMonth(d)) return; (C.wt[String(d.target).trim()] = C.wt[String(d.target).trim()] || []).push(d); });
    (S.recs["absence.status"] || []).forEach(function(x){ var d = x.data; if (!d.target || d.prior || !d.start) return; d = Object.assign({}, d, { end: abEnd(d) || "" }); if (!inMonth(d)) return; (C.abs[String(d.target).trim()] = C.abs[String(d.target).trim()] || []).push(d); });
    // 휴가 현황: 하루 단위 휴가(수유시간 제외) — 그 날은 지각·출퇴근 누락에서 자동 제외
    (S.recs["leave.status"] || []).forEach(function(x){ var d = x.data; if (!d.target || d.prior || !d.start || d.type === "수유시간") return; d = Object.assign({}, d, { end: d.end || d.start }); if (!inMonth(d)) return; (C.lv[String(d.target).trim()] = C.lv[String(d.target).trim()] || []).push(d); });
    (S.recs["leave.status"] || []).forEach(function(x){ var d = x.data; if (!d.target || d.type !== "배우자 출산휴가" || !d.start || !inMonth(d)) return; (C.spouse[String(d.target).trim()] = C.spouse[String(d.target).trim()] || []).push(d); });
    C.staff = function(name, mail){ return (mail && C.byMail[String(mail).toLowerCase()]) || C.byName[name] || null; };
    function on(l, dt){ return (l || []).filter(function(d){ var s = d.start ? parseD(d.start) : null, e = d.end ? parseD(d.end) : null; return !(s && s > dt) && !(e && e < dt); }); }
    C.wtOn = function(name, dt){ return on(C.wt[name], dt); };
    C.absOn = function(name, dt){ return on(C.abs[name], dt)[0] || null; };
    C.spouseOn = function(name, dt){ return on(C.spouse[name], dt)[0] || null; };
    C.lvOn = function(name, dt){ return on(C.lv[name], dt)[0] || null; };
    C.lvText = function(d){ return "휴가 (" + (d.type || "휴가") + " " + normDate(d.start) + (normDate(d.end) && normDate(d.end) !== normDate(d.start) ? "~" + normDate(d.end) : "") + ")"; };
    C.absMonth = function(name){ return (C.abs[name] || [])[0] || null; };
    C.per = function(d){ return normDate(d.start) + "~" + (normDate(d.end) || ""); };
    // 그 달과 겹치는 휴직 · 출퇴근 체크 예외 기간 (비고 표기용)
    C.monthPeriods = function(name){ var o = [];
      (C.abs[name] || []).forEach(function(d){ o.push("휴직 (" + C.per(d) + ")"); });
      (C.wt[name] || []).forEach(function(d){ if (wtHas(d, "출퇴근 체크 예외자")) o.push("출퇴근 체크 예외 (" + C.per(d) + ")"); });
      (C.lv[name] || []).forEach(function(d){ o.push(C.lvText(d)); });
      return o; };
    C.spouseMonth = function(name){ return (C.spouse[name] || [])[0] || null; };
    // 그날 근무 기준: { kind:"fixed"|"sel"|"std", req:분, cin:분, label, noCheck }
    C.basis = function(name, dt){
      var l = C.wtOn(name, dt), b = { kind: "std", req: 480, label: "", noCheck: false };
      l.forEach(function(d){ if (wtHas(d, "출퇴근 체크 예외자")){ b.noCheck = true; b.ncLabel = "출퇴근 체크 예외 (" + C.per(d) + ")"; }
        if (wtScheme(d) === "고정근무제" && schedObj(d.sched)){ var x = schedDayMin(schedObj(d.sched), dt.getDay()); b.kind = "fixed"; b.req = x ? x.work : 0; b.cin = x ? x.cin : null; b.off = !x; b.label = "고정근무 " + (x ? hhmm(x.cin) + "~" + hhmm(x.cout) : DOW[dt.getDay()] + " 휴무"); }
        else if (b.kind !== "fixed" && d.weekly_hours && +d.weekly_hours > 0 && +d.weekly_hours !== 40){ b.kind = "sel"; b.req = Math.round(480 * (+d.weekly_hours) / 40); b.label = (wtHas(d, "근로시간 단축자") ? "단축" : wtHas(d, "단시간근로자") ? "단시간" : "선택적") + " 주" + d.weekly_hours + "h"; } });
      return b;
    };
    return C;
  }
  // 입·퇴사 표기 (자동 필터링 실행일에 올라 있는 인원 현황 기준)
  function empText(st, y, mo){ if (!st) return ""; var l = [], j = normDate(st.join), ld = normDate(st.last_day), p = y + "-" + pad(mo);
    if (j && j.slice(0, 7) === p) l.push("입사 " + j);
    if (st.inactive || ld){ if (ld && ld.slice(0, 7) <= p) l.push("퇴사 " + ld); else if (st.inactive && !ld) l.push("퇴사"); }
    return l.join(" · "); }

  function computeAll(){
    var p = F.params, f1 = F.files.f1, f2 = F.files.f2, res = { late: [], missing: [], under: [], over: [], rest: [], people: {} };
    var lateBase = pTime(p.lateTime) || 600, exLeave = (+p.excludeLeaveHours || 6) * 60, stdRest = +p.stdRest || 60, hs = holSet(p.holidays);
    var always = splitList(p.excludeAlways), monthEx = splitList(p.excludeMonth), dayVals = splitList(p.workDayValues);
    var C = attCtx(F.year, F.month, F.files.f3 ? F.files.f3.staff : null), mS = new Date(F.year, F.month - 1, 1), mE = new Date(F.year, F.month, 0);
    function mvx(r, map, k){ return map[k] ? r[map[k]] : undefined; }
    var rows1 = f1 ? f1.rows.map(function(r){
      var date = pDate(mvx(r, f1.map, "date")), name = String(mvx(r, f1.map, "name") || "").trim();
      return { name: name, email: String(mvx(r, f1.map, "loginId") || "").trim(), dept: String(mvx(r, f1.map, "dept") || "").trim(), date: date,
        dayType: String(mvx(r, f1.map, "dayType") || "").trim(), cin: pTime(mvx(r, f1.map, "checkin")), cout: pTime(mvx(r, f1.map, "checkout")),
        leave: pMin(mvx(r, f1.map, "leave")) || 0, rest: pMin(mvx(r, f1.map, "rest")) };
    }).filter(function(r){ return r.name && r.date; }) : [];
    // 사람 정보: 인원 현황(로그인 아이디 → 이름 순으로 매칭)
    function person(name, mail, dept){
      var P = res.people[name]; if (P) { if (!P.email && mail) P.email = mail; return P; }
      var st = C.staff(name, mail);
      P = res.people[name] = { email: mail || (st && st.email) || "", dept: dept || (st && st.team) || "", org: st ? (st.org || st.division || "") : "", pos: st ? (st.position || "") : "", emp: empText(st, F.year, F.month), st: st };
      return P;
    }
    rows1.forEach(function(r){ person(r.name, r.email, r.dept); });
    function stdDay(dt){ var w = dt.getDay(); return w >= 1 && w <= 5 && !hs[ymd(dt)]; }
    function workday(r, b){ if (hs[ymd(r.date)]) return false; if (/휴일|휴무/.test(r.dayType || "")) return false; var w = r.date.getDay();
      if (b.kind === "fixed") return !b.off; if (w < 1 || w > 5) return false;
      if (dayVals.length && r.dayType) return dayVals.some(function(v){ return r.dayType.indexOf(v) >= 0; }); return true; }
    // 비고: 퇴사 > 휴직·배우자출산휴가 기간 > 입사월 > 근무형태 · 이번 달 제외
    function noteDay(name, dt, b){ var P = res.people[name] || {}, st = P.st, n = [];
      var ld = st ? normDate(st.last_day) : "", j = st ? normDate(st.join) : "";
      if (st && (st.inactive || ld) && (!ld || ymd(dt) > ld)) n.push("퇴사");
      var ab = C.absOn(name, dt), sp = C.spouseOn(name, dt);
      var lvd = C.lvOn(name, dt);
      if (ab) n.push("휴직 (" + C.per(ab) + ")"); else if (lvd) n.push(C.lvText(lvd)); else if (sp) n.push("배우자출산휴가");
      if (j && ymd(dt) < j) n.push("입사 전"); else if (j && j.slice(0, 7) === F.year + "-" + pad(F.month)) n.push("입사월");
      if (b && b.label) n.push(b.label);
      if (b && b.ncLabel) n.push(b.ncLabel);
      if (monthEx.some(function(e){ return name.indexOf(e) >= 0; })) n.push("이번 달 제외");
      return n.join(" · "); }
    function noteMonth(name, label){ var P = res.people[name] || {}, st = P.st, n = [], ld = st ? normDate(st.last_day) : "", j = st ? normDate(st.join) : "";
      if (st && (st.inactive || ld) && (!ld || ld.slice(0, 7) <= F.year + "-" + pad(F.month))) n.push("퇴사");
      var sp = C.spouseMonth(name); n = n.concat(C.monthPeriods(name));
      if (sp) n.push("배우자출산휴가");
      if (j && j.slice(0, 7) === F.year + "-" + pad(F.month)) n.push("입사월");
      if (label) n.push(label);
      if (monthEx.some(function(e){ return name.indexOf(e) >= 0; })) n.push("이번 달 제외");
      return n.join(" · "); }
    function exByNote(n){ return /퇴사|휴직|휴가 \(|배우자출산휴가|입사 전|이번 달 제외/.test(n || ""); }
    // 월 단위(미달·초과): 휴직·출퇴근 체크 예외는 그 기간만 기준에서 빼고, 한 달 소정근로일 전부면 제외
    function exMonth(n, dl){ return /퇴사|배우자출산휴가|입사 전|이번 달 제외/.test(n || "") || !!(dl && dl.full); }
    function offDay(name, dt, b){ return !!(C.absOn(name, dt) || (b && b.noCheck)); }
    function base(r){ var P = res.people[r.name]; return { name: r.name, dept: r.dept || P.dept, org: P.org, pos: P.pos, emp: P.emp, email: r.email || P.email }; }
    rows1.forEach(function(r){
      var b = C.basis(r.name, r.date); if (!workday(r, b)) return;
      var dk = ymd(r.date), note = noteDay(r.name, r.date, b);
      // 지각: 출근 시각이 기준보다 늦은 날 (2시간 부재 13:00 · 4시간 부재 14:00, 고정근무자는 그날 출근 시각 + 부재)
      if (r.cin !== null){
        var thr = b.kind === "fixed" && b.cin != null ? b.cin : lateBase, eff = b.kind === "fixed" && b.cin != null ? b.cin + (r.leave === 120 || r.leave === 240 ? r.leave : 0) : (r.leave === 120 ? 780 : r.leave === 240 ? 840 : lateBase);
        if (r.cin > thr){
          var exd = exByNote(note) || b.noCheck || (r.leave > 0 && (r.date.getDay() === 5 || !(r.leave === 120 || r.leave === 240) || r.cin <= eff));
          res.late.push(Object.assign(base(r), { k: "late|" + r.name + "|" + dk, dkey: dk, date: fmtD(r.date), cin: hhmm(r.cin), cout: hhmm(r.cout), leave: r.leave ? hhmm(r.leave) : "-", late: hhmm(Math.max(0, r.cin - eff)), late_m: Math.max(0, r.cin - eff), note: note, exd: exd }));
        }
      }
      // 출퇴근 체크 누락: 부재 6시간 이상(6h·8h)·항상 제외·출퇴근 체크 예외자는 뺌
      if (r.leave < exLeave && !b.noCheck && !always.some(function(e){ return r.name.indexOf(e) >= 0; }) && (r.cin === null || r.cout === null))
        res.missing.push(Object.assign(base(r), { k: "miss|" + r.name + "|" + dk, dkey: dk, date: fmtD(r.date), cin: r.cin === null ? "기록 없음" : hhmm(r.cin), cout: r.cout === null ? "기록 없음" : hhmm(r.cout), leave: r.leave ? hhmm(r.leave) : "-", note: note, exd: exByNote(note) }));
    });
    rows1.forEach(function(r){ if (r.rest !== null && r.rest > stdRest) res.rest.push({ k: "rest|" + r.name + "|" + ymd(r.date), name: r.name, date: fmtD(r.date), rest: hhmm(r.rest), excess: r.rest - stdRest }); });
    var excess = {}; res.rest.forEach(function(r){ if (!F.restSelf[r.k]) excess[r.name] = (excess[r.name] || 0) + r.excess; });
    // 개인 기준: 근무형태가 겹치는 날만 그 기준(고정근무: 요일별 시각 − 휴게, 선택적: 8h × 주소정/40)으로 바꿔 계산
    function personalDelta(name){ var dm = 0, labels = {}, d = new Date(mS), wd = 0, off = 0;
      while (d <= mE){ var b = C.basis(name, d), std = stdDay(d) ? 480 : 0, req = std;
        if (b.kind === "fixed") req = hs[ymd(d)] || b.off ? 0 : b.req; else if (b.kind === "sel") req = std ? b.req : 0;
        if (b.kind !== "std" && b.label) labels[b.label] = 1;
        if (req > 0){ wd++; if (offDay(name, d, b)){ off++; req = 0; } }
        dm += req - std; d.setDate(d.getDate() + 1); }
      return { h: dm / 60, label: Object.keys(labels).filter(Boolean).join(", "), full: wd > 0 && off === wd }; }
    var AB = attBase(p, F.year, F.month), minH = AB.min, maxH = AB.max, deltas = {};
    function delta(name){ return deltas[name] || (deltas[name] = personalDelta(name)); }
    // 사람별 합계(휴직·출퇴근 체크 예외 날은 뺌): 실근로 = 출근~퇴근 − 휴게(휴일 포함), 부재, 과다휴게 보정분 / 근로일만 따로
    var exRow = {}; res.rest.forEach(function(r){ if (!F.restSelf[r.k]) exRow[r.k] = r.excess; });
    var agg = {};
    function workMin(r){ if (r.cin === null || r.cout === null) return 0; var t = r.cout - r.cin; if (t < 0) t += 1440; return Math.max(0, t - (r.rest || 0)); }
    rows1.forEach(function(r){ var b = C.basis(r.name, r.date); if (offDay(r.name, r.date, b)) return;
      var g = agg[r.name] || (agg[r.name] = { work: 0, leave: 0, ex: 0, wWork: 0, wLeave: 0, wEx: 0, wDays: 0 }), t = workMin(r), ex = exRow["rest|" + r.name + "|" + ymd(r.date)] || 0;
      g.work += t; g.leave += r.leave || 0; g.ex += ex;
      if (workday(r, b)){ g.wWork += t; g.wLeave += r.leave || 0; g.wEx += ex; g.wDays++; } });
    if (minH){
      var f2h = {}, names = Object.keys(agg);
      if (f2) f2.rows.forEach(function(r){ var n = String(r[f2.map.name] || "").trim(); if (!n || Object.prototype.hasOwnProperty.call(f2h, n)) return; f2h[n] = pHours(r[f2.map.actual]); if (!agg[n]) names.push(n); });
      names.forEach(function(name){ var P = person(name, "", ""), g = agg[name], dl = delta(name), bs = r2(Math.max(0, minH + dl.h));
        var actual = g ? g.work / 60 : (f2h[name] || 0), lvh = g ? g.leave / 60 : 0, exh = g ? g.ex / 60 : 0, adj = actual + lvh + exh;
        if (bs > 0 && adj < bs){ var nt = noteMonth(name, dl.label); if (!g) nt = (nt ? nt + " · " : "") + "근로시간 현황 기준(출퇴근 기록 없음)";
          res.under.push({ k: "under|" + name, name: name, dept: P.dept, org: P.org, pos: P.pos, emp: P.emp, email: P.email, actual: r2(actual), leave_h: r2(lvh), excess: r2(exh), adj: r2(adj), base: bs, short_h: r2(bs - adj), note: nt, exd: exMonth(nt, dl) }); }
      });
    }
    if (maxH && rows1.length){
      // 근로일(휴일·휴무일 제외)의 실근로 + 부재 + 과다휴게 보정
      Object.keys(agg).forEach(function(name){ var g = agg[name]; if (!g.wDays) return; var P = person(name, "", ""), dl = delta(name), bs = r2(Math.max(0, maxH + dl.h)), wk = g.wWork / 60, lvh = g.wLeave / 60, exh = g.wEx / 60, adj = wk + lvh + exh;
        if (adj > bs){ var nt = noteMonth(name, dl.label);
          res.over.push({ k: "over|" + name, name: name, dept: P.dept, org: P.org, pos: P.pos, emp: P.emp, email: P.email, weekday: r2(wk), leave_h: r2(lvh), excess: r2(exh), adj: r2(adj), base: bs, over_h: r2(adj - bs), note: nt, exd: exMonth(nt, dl) }); } });
    }
    // 야간(22:00~06:00) · 휴(무)일 근로 — 위반 판단과 별개 참고 집계
    var nh = { rows: [], people: [] }, nhp = {};
    rows1.forEach(function(r){ if (r.cin === null || r.cout === null) return; var b = C.basis(r.name, r.date), st = r.cin, en = r.cout; if (en < st) en += 1440;
      var night = Math.max(0, Math.min(en, 360) - st) + Math.max(0, Math.min(en, 1800) - Math.max(st, 1320));
      var hol = !workday(r, b), hm = hol ? Math.max(0, en - st - (r.rest || 0)) : 0, dw = r.date.getDay();
      if (!night && !hm) return;
      var kind = !hol ? "근로일" : hs[ymd(r.date)] ? "공휴일" : /휴무/.test(r.dayType || "") ? "휴무일" : /휴일/.test(r.dayType || "") ? "휴일" : dw === 6 ? "토요일" : dw === 0 ? "일요일" : "휴무일(근무형태)";
      var P = person(r.name, r.email, r.dept);
      nh.rows.push({ name: r.name, org: P.org, dept: r.dept || P.dept, pos: P.pos, date: fmtD(r.date), dkey: ymd(r.date), kind: kind, cin: hhmm(r.cin), cout: hhmm(r.cout), rest: r.rest ? hhmm(r.rest) : "-", hol_h: r2(hm / 60), night_h: r2(night / 60) });
      var q = nhp[r.name] || (nhp[r.name] = { name: r.name, org: P.org, dept: r.dept || P.dept, pos: P.pos, night_h: 0, night_days: 0, hol_days: 0, hol_h: 0 });
      if (night){ q.night_h += night / 60; q.night_days++; } if (hm){ q.hol_days++; q.hol_h += hm / 60; } });
    nh.people = Object.keys(nhp).map(function(n){ var q = nhp[n]; q.night_h = r2(q.night_h); q.hol_h = r2(q.hol_h); return q; }).sort(function(a, b){ return a.name.localeCompare(b.name); });
    nh.rows.sort(function(a, b){ return a.name.localeCompare(b.name) || a.dkey.localeCompare(b.dkey); });
    res.nh = nh;
    // 결과 화면에서 고친 사업부 유지
    var OE = F.orgEdit || {}; Object.keys(OE).forEach(function(n){ ["late", "missing", "under", "over"].forEach(function(k){ res[k].forEach(function(r){ if (r.name === n) r.org = OE[n]; }); }); nh.rows.concat(nh.people).forEach(function(r){ if (r.name === n) r.org = OE[n]; }); });
    ["late", "missing", "under", "over"].forEach(function(k){ res[k].sort(function(a, b){ return a.name.localeCompare(b.name) || String(a.dkey || "").localeCompare(String(b.dkey || "")); }); });
    return res;
  }

  /* ---------- 자동 필터링 ---------- */
  function vFilter(c){
    var host = $("#vb"), w = can("att.violations", "write"), now = new Date();
    if (F.year == null){ F.year = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear(); F.month = now.getMonth() === 0 ? 12 : now.getMonth(); F.site = sites()[0]; }
    if (!HOL[F.year]){ host.innerHTML = '<p class="hint">' + F.year + '년 공휴일을 불러오는 중…</p>'; loadHol(F.year).then(function(){ if ($("#vb") === host) vFilter(c); }); return; }
    if (!F.params){ F.params = Object.assign({}, DEF_PARAMS, setting("params", {})); }
    if (!F.params.holidays && F.params.holYm !== F.year + "-" + F.month){ F.params.holidays = holText(F.year, F.month); F.params.holYm = F.year + "-" + F.month; }
    var saved = ATT.months.filter(function(m){ return m.year === F.year && m.month === F.month && m.site === F.site; })[0];
    var wd = workdaysIn(F.year, F.month, holSet(F.params.holidays)), AB = attBase(F.params, F.year, F.month);
    var h = '<div class="hint" style="font-size:12.5px;margin-bottom:12px">WORKS에서 내려받은 출퇴근 현황·근로시간 현황 엑셀을 올리면 지각·출퇴근 누락·의무 근로시간 미달·최대 근로시간 초과 대상을 자동으로 뽑습니다. 계산은 이 브라우저 안에서 하고, 「월 결과 저장」을 누르면 결과와 원본 파일이 포털에 보관됩니다. 그룹웨어가 바뀌면 「열 매핑」만 다시 맞추면 됩니다.</div>' +
      '<section class="panel" style="margin-top:0"><div class="step-h"><span class="n">1</span><b>기간·사업장</b></div><div class="rec-tools">' +
      '<select id="fy">' + [now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map(function(y){ return '<option' + (y === F.year ? " selected" : "") + '>' + y + '</option>'; }).join("") + '</select>' +
      '<select id="fm">' + [1,2,3,4,5,6,7,8,9,10,11,12].map(function(m){ return '<option value="' + m + '"' + (m === F.month ? " selected" : "") + '>' + m + '월</option>'; }).join("") + '</select>' +
      '<select id="fs">' + sites().map(function(s){ return '<option' + (s === F.site ? " selected" : "") + '>' + esc(s) + '</option>'; }).join("") + '</select>' +
      (can("att.violations", "edit") ? '<button class="btn sm ghost" id="siteEd">사업장 목록 편집</button>' : '') +
      (saved ? '<span class="badge good">저장된 결과 있음 · 버전 ' + Math.max(1, verList(saved).length) + '개' + (saved.params && saved.params.finalId ? ' · 최종 지정됨' : ' · 최종 미지정') + '</span> <a href="#/c/att/violations/hist" id="goHist" style="font-size:12.5px">저장 이력 보기</a>' + (F.savedId !== saved.id ? '<button class="btn sm" id="loadSaved">대시보드 반영 버전 불러오기</button>' : '') : '<span class="hint" style="font-size:12px">이 달은 아직 저장된 결과가 없습니다.</span>') + '</div></section>' +
      '<section class="panel"><div class="step-h"><span class="n">2</span><b>기준값</b><span class="hint" style="font-size:12px">이 달 소정근로일(평일 − 공휴일) ' + wd + '일 · 비워 두면 소정근로일 기준으로 의무(8H×소정근로일)·최대(의무+10H)를 자동 산정해 판단하고, 직접 입력한 칸만 그 값으로 판단합니다. 지금 적용: 소정근로일 <b id="abWd">' + AB.wd + '</b>일 · 의무 <b id="abMin">' + hhm(AB.min) + '</b> · 최대 <b id="abMax">' + hhm(AB.max) + '</b></span></div>' +
      '<div class="pgrid">' +
      '<label>소정근로일<input id="pw" type="number" value="' + esc(F.params.workdays) + '" placeholder="' + wd + '"></label>' +
      '<label>월 의무 근로시간(h)<input id="pmin" type="number" step="0.01" value="' + esc(F.params.minHours) + '" placeholder="자동 ' + AB.wd * 8 + '"></label>' +
      '<label>월 최대 근로시간(h)<input id="pmax" type="number" step="0.01" value="' + esc(F.params.maxHours) + '" placeholder="자동 ' + (AB.wd * 8 + 10) + '"></label>' +
      '<label>지각 기준 시각<input id="plate" value="' + esc(F.params.lateTime) + '"></label>' +
      '<label>표준 휴게(분)<input id="prest" type="number" value="' + esc(F.params.stdRest) + '"></label>' +
      '<label>누락 확인 제외 부재(시간 이상 · 6h·8h 부재일)<input id="pexl" type="number" value="' + esc(F.params.excludeLeaveHours) + '"></label>' +
      '<label>근무일구분 값(선택)<input id="pdv" value="' + esc(F.params.workDayValues) + '" placeholder="비우면 평일 전체"></label>' +
      '<label class="wide">누락 확인에서 항상 제외(퇴사예정·환경미화 등)<input id="pea" value="' + esc(F.params.excludeAlways) + '" placeholder="쉼표로 구분"></label>' +
      '<label class="wide">이번 달 제외(입사·복직 등)<input id="pem" value="' + esc(F.params.excludeMonth) + '" placeholder="쉼표로 구분 — 결과에 \'제외\'가 기본 체크"></label>' +
      '<label class="wide">이번 달 공휴일·휴무일(토·일 외, YYYY-MM-DD 쉼표 구분 · 근무일에서 빼고 출퇴근 누락으로 보지 않음) <span class="hint" style="font-weight:400">자동: ' + esc(HOL[F.year] ? HOL[F.year].src : "") + ' · 회사 휴무일은 직접 추가</span><input id="phol" value="' + esc(F.params.holidays) + '"><button type="button" class="btn sm ghost" id="pholAuto" style="margin-top:4px;align-self:start">' + F.month + '월 공휴일 자동 채우기</button></label></div>' +
      '<p class="hint" style="font-size:12px;margin:8px 0 0">기본은 선택적 근로시간제(1주 40시간) 기준입니다. <a href="#/c/att/worktypes/list">근무형태 현황</a>에 등록된 사람은 이 달과 겹치는 날만 그 기준(선택적: 8h × 1주 소정근로시간/40, 고정근무: 요일별 출퇴근 시각 − 휴게)으로 판단하고, <b>「출퇴근 체크 예외자」와 <a href="#/c/absence/status/list">휴직·복직 현황</a>의 휴직자는 고른 연·월 중 그 기간에 해당하는 날만</b> 지각·출퇴근 누락에서 자동 제외(비고: 휴직 (시작~종료) · 출퇴근 체크 예외 (시작~종료))하고, 의무근로시간 미달·최대근로시간 초과는 그 날들을 기준 시간에서 뺍니다(한 달 내내면 제외). 사업부·입사·퇴사는 <a href="#/staff">재직자 현황</a>, 배우자 출산휴가는 휴가 현황 기준입니다.</p></section>' +
      ['f1', 'f2'].map(function(k, i){
        var fl = F.files[k], title = k === "f1" ? "출퇴근 현황 업로드" : "근로시간 현황 업로드", desc = k === "f1" ? "WORKS 관리자서비스 › 근태 › 근태현황 › 출퇴근 현황 (지각·누락·최대 근로시간)" : "WORKS 관리자서비스 › 근태 › 근태현황 › 근로시간 현황 (의무 근로시간)";
        var fields = k === "f1" ? FIELDS1 : FIELDS2;
        return '<section class="panel"><div class="step-h"><span class="n">' + (i + 3) + '</span><b>' + title + '</b><span class="hint" style="font-size:12px">' + desc + '</span></div><div class="rec-tools">' +
          (w ? '<label class="btn sm primary" style="cursor:pointer">파일 선택<input type="file" accept=".xlsx,.xls,.csv" data-up="' + k + '" hidden></label>' : '') +
          (fl ? '<span><b>' + esc(fl.name) + '</b> · ' + fl.rows.length + '행</span>' : '<span class="hint" style="font-size:12.5px">아직 파일이 없습니다.</span>') + '</div>' +
          (fl ? '<details class="mapbox"><summary>열 매핑 확인·변경' + (fields.some(function(f){ return f[2] && !fl.map[f[0]]; }) ? ' <span class="badge danger">필수 열 미지정</span>' : '') + '</summary><div class="pgrid">' + fields.map(function(f){
            return '<label>' + esc(f[1]) + (f[2] ? " *" : "") + '<select data-map="' + k + '" data-f="' + f[0] + '"><option value="">(없음)</option>' + fl.headers.map(function(hd){ return '<option' + (hd === fl.map[f[0]] ? " selected" : "") + '>' + esc(hd) + '</option>'; }).join("") + '</select></label>'; }).join("") +
            '</div><p class="hint" style="font-size:12px">바꾼 매핑은 저장되어 다음 업로드에도 쓰입니다.</p></details>' : '') + '</section>';
      }).join("") +
      (function(){ var r3 = F.files.f3, sc = staffRecs().length;
        return '<section class="panel"><div class="step-h"><span class="n">5</span><b>인원 현황 업로드 (선택)</b><span class="hint" style="font-size:12px">매월 「인원 현황 데이터」 파일 · 사업부·직책·입사일·퇴사(마지막 근로일) 표기에 씁니다</span></div><div class="rec-tools">' +
          (w ? '<label class="btn sm primary" style="cursor:pointer">파일 선택<input type="file" accept=".xlsx,.xls,.csv" id="upRoster" hidden></label>' : '') +
          (r3 ? '<span><b>' + esc(r3.name) + '</b> · ' + r3.staff.length + '명 — 이 파일 기준으로 표기합니다</span><button class="btn sm ghost" id="rmRoster">빼기</button>'
              : '<span class="hint" style="font-size:12.5px">' + (F.result && F.result.fromSaved && F.params.rosterSrc ? '저장 당시 기준: ' + esc(F.params.rosterSrc) + ' · ' : '') + '올리지 않으면 지금 포털 <a href="#/staff">재직자 현황</a>에 올라 있는 인원 현황(' + sc + '명) 기준으로 표기합니다.</span>') +
          '</div><p class="hint" style="font-size:12px;margin:6px 0 0">올린 인원 현황 파일은 이 화면에서 읽기만 하고 포털에 보관하지 않습니다(휴대폰 번호 등 개인정보 보호). 휴대폰 번호 열은 읽지 않습니다.</p></section>'; })() +
      '<div id="fres"></div>';
    host.innerHTML = h;
    if ($("#upRoster")) $("#upRoster").onchange = function(e){ var f = e.target.files[0]; if (f) readRosterAtt(c, f); };
    if ($("#rmRoster")) $("#rmRoster").onclick = function(){ delete F.files.f3; if (F.files.f1 || F.files.f2) F.result = computeAll(); vFilter(c); };
    function readParams(){
      F.params.workdays = $("#pw").value; F.params.minHours = $("#pmin").value; F.params.maxHours = $("#pmax").value; F.params.lateTime = $("#plate").value;
      F.params.stdRest = $("#prest").value; F.params.excludeLeaveHours = $("#pexl").value; F.params.workDayValues = $("#pdv").value; F.params.excludeAlways = $("#pea").value; F.params.holidays = $("#phol").value; F.params.excludeMonth = $("#pem").value;
    }
    $("#pholAuto").onclick = async function(){ delete HOL[F.year]; await loadHol(F.year); $("#phol").value = holText(F.year, F.month); readParams(); F.params.holYm = F.year + "-" + F.month; if (F.files.f1 || F.files.f2){ F.result = computeAll(); } vFilter(c); };
    $("#fy").onchange = function(e){ F.params.holidays = ""; F.year = +e.target.value; F.result = null; F.savedId = null; vFilter(c); };
    $("#fm").onchange = function(e){ F.params.holidays = ""; F.month = +e.target.value; F.result = null; F.savedId = null; vFilter(c); };
    $("#fs").onchange = function(e){ F.site = e.target.value; F.result = null; F.savedId = null; vFilter(c); };
    if ($("#siteEd")) $("#siteEd").onclick = function(){ var v = window.prompt("사업장 목록 (쉼표로 구분)", sites().join(", ")); if (v == null) return; var l = splitList(v); if (!l.length) return; saveSetting("sites", l).then(function(ok){ if (ok){ F.site = l[0]; vFilter(c); } }); };
    function showBase(){ var b = attBase({ workdays: $("#pw").value, minHours: $("#pmin").value, maxHours: $("#pmax").value, holidays: $("#phol").value }, F.year, F.month);
      $("#pmin").placeholder = "자동 " + b.wd * 8; $("#pmax").placeholder = "자동 " + (b.wd * 8 + 10);
      $("#abWd").textContent = b.wd; $("#abMin").textContent = hhm(b.min); $("#abMax").textContent = hhm(b.max); }
    ["#pw", "#pmin", "#pmax", "#phol"].forEach(function(q){ if ($(q)) $(q).addEventListener("input", showBase); });
    $all(".pgrid input", host).forEach(function(i){ i.addEventListener("change", function(){ readParams(); if (F.files.f1 || F.files.f2){ F.result = computeAll(); drawResult(c); } }); });
    $all("[data-up]", host).forEach(function(inp){ inp.onchange = function(){ var file = inp.files[0]; if (file) readUpload(c, inp.dataset.up, file); }; });
    $all("select[data-map]", host).forEach(function(s){ s.onchange = function(){ var fl = F.files[s.dataset.map]; fl.map[s.dataset.f] = s.value; saveSetting("map_" + s.dataset.map, fl.map); readParams(); F.result = computeAll(); vFilter(c); }; });
    if ($("#loadSaved")) $("#loadSaved").onclick = function(){ loadSavedMonth(saved); vFilter(c); };
    if (F.result) drawResult(c);
  }
  // 자동 필터링용 인원 현황 읽기(재직자 현황 업로드와 같은 열 인식 · 휴대폰 번호 등은 읽지 않음)
  async function readRosterAtt(c, f){
    try {
      var wb = XLSX.read(await f.arrayBuffer(), { type: "array", cellDates: true }), out = [];
      wb.SheetNames.forEach(function(n){ if (out.length) return; var aoa = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: "", raw: false, dateNF: "yyyy-mm-dd" }), hi = -1;
        for (var i = 0; i < Math.min(15, aoa.length); i++){ if (aoa[i].some(function(x){ return ROSTER_COLS[0][2].test(String(x).trim()); }) && aoa[i].some(function(x){ return ROSTER_COLS[10][2].test(String(x).trim()) || /사업부|부서|팀/.test(String(x)); })){ hi = i; break; } }
        if (hi < 0) return; var head = aoa[hi].map(function(x){ return String(x).trim(); }), map = {};
        ROSTER_COLS.forEach(function(col){ map[col[0]] = head.findIndex(function(h){ return col[2].test(h); }); });
        aoa.slice(hi + 1).forEach(function(r){ var o = {}; ["target", "emp_id", "division", "org", "team", "part", "position", "email", "status", "join", "last_day"].forEach(function(k){ var v = map[k] >= 0 ? String(r[map[k]] == null ? "" : r[map[k]]).trim() : ""; o[k] = v === "-" ? "" : v; });
          if (!o.target) return; o.join = normDate(o.join); o.last_day = normDate(o.last_day); o.inactive = /퇴직|퇴사/.test(o.status); out.push(o); }); });
      if (!out.length){ alert("「이름(성명)」 열이 있는 시트를 찾지 못했습니다. 인원 현황 데이터 파일인지 확인해 주세요."); return; }
      F.files.f3 = { name: f.name, staff: out };
      if (F.files.f1 || F.files.f2) F.result = computeAll(); vFilter(c); toast("인원 현황 " + out.length + "명을 읽었습니다.");
    } catch(err){ alert("파일을 읽지 못했습니다: " + err.message); }
  }
  function loadSavedMonth(m){
    F.files = {}; F.savedId = m.id; F.params = Object.assign({}, DEF_PARAMS, m.params || {}); F.ex = {}; F.restSelf = {}; F.orgEdit = {};
    F.result = { late: m.late || [], missing: m.missing || [], under: m.under || [], over: m.over || [], rest: [], people: {}, fromSaved: true, nh: (m.params && m.params.nh) || null };
    ["late", "missing", "under", "over"].forEach(function(k){ F.result[k].forEach(function(r){ F.ex[r.k] = !!r.ex; }); });
  }
  function readUpload(c, k, file){
    if (!window.XLSX){ alert("엑셀 읽기 도구를 불러오지 못했습니다. 새로고침 후 다시 시도하세요."); return; }
    var rd = new FileReader();
    rd.onload = function(e){
      try {
        var wb = XLSX.read(new Uint8Array(e.target.result), { type: "array" });
        var rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: "" });
        if (!rows.length){ alert("데이터가 없는 파일입니다."); return; }
        var headers = Object.keys(rows[0]);
        F.files[k] = { name: file.name, file: file, rows: rows, headers: headers, map: guess(headers, k === "f1" ? FIELDS1 : FIELDS2, setting("map_" + k, null)) };
        if (F.savedId){ F.savedId = null; F.ex = {}; F.orgEdit = {}; }
        F.result = computeAll(); vFilter(c);
      } catch(err){ alert("파일을 읽지 못했습니다: " + err.message); }
    };
    rd.readAsArrayBuffer(file);
  }
  // 결과 열: [제목, 키, 표시 방식] — 시간 값은 숫자(시간)로 저장하고 화면·엑셀에는 144:40 형식으로 보여 줍니다.
  var RES_DEF = {
    late: ["지각", [["성명", "name"], ["사업부", "org"], ["부서", "dept"], ["직책", "pos"], ["근무일", "date"], ["출근", "cin"], ["퇴근", "cout"], ["부재", "leave"], ["지각시간", "late"], ["입·퇴사", "emp"], ["비고", "note"]]],
    missing: ["출퇴근 체크 누락", [["성명", "name"], ["사업부", "org"], ["부서", "dept"], ["직책", "pos"], ["날짜", "date"], ["출근", "cin"], ["퇴근", "cout"], ["부재", "leave"], ["입·퇴사", "emp"], ["비고", "note"]]],
    under: ["의무 근로시간 미달", [["성명", "name"], ["사업부", "org"], ["부서", "dept"], ["직책", "pos"], ["실근로", "actual", "h"], ["부재", "leave_h", "h"], ["과다휴게 보정 후", "adj", "h"], ["기준", "base", "h"], ["미달", "short_h", "h"], ["입·퇴사", "emp"], ["비고", "note"]]],
    over: ["최대 근로시간 초과", [["성명", "name"], ["사업부", "org"], ["부서", "dept"], ["직책", "pos"], ["평일 실근로", "weekday", "h"], ["부재", "leave_h", "h"], ["과다휴게 보정 후", "adj", "h"], ["기준", "base", "h"], ["초과", "over_h", "h"], ["입·퇴사", "emp"], ["비고", "note"]]]
  };
  function resVal(r, cc){ var v = r[cc[1]]; if (v == null) return ""; return cc[2] === "h" ? hhm(v) : v; }
  function isEx(r){ return Object.prototype.hasOwnProperty.call(F.ex, r.k) ? F.ex[r.k] : !!r.exd; }
  // 출퇴근 체크 누락: 사람별로 묶기(제외하지 않은 날이 하루라도 있으면 1명)
  function missPeople(rows, exf){ var g = {}, o = []; rows.forEach(function(r){ var x = g[r.name]; if (!x){ x = g[r.name] = { name: r.name, org: r.org, dept: r.dept, emp: r.emp, note: r.note, rows: [] }; o.push(x); } x.rows.push(r); });
    o.forEach(function(x){ x.live = x.rows.filter(function(r){ return !exf(r); }); }); return o; }
  function drawResult(c){
    var host = $("#fres"), R = F.result, w = can("att.violations", "write"); if (!host || !R) return;
    // 다시 그려도 보던 위치 그대로: 펼침 상태 · 표 스크롤 · 화면 스크롤
    var keepV = host.innerHTML ? { y: window.scrollY, open: $all("details", host).map(function(d){ return d.open; }), sc: $all(".tbl-box", host).map(function(b){ return [b.scrollTop, b.scrollLeft]; }) } : null;
    var cnt = function(k){ return R[k].filter(function(r){ return !isEx(r); }).length; };
    var lateP = {}; R.late.forEach(function(r){ if (!isEx(r)) lateP[r.name] = 1; });
    var mp = missPeople(R.missing, isEx), mpLive = mp.filter(function(x){ return x.live.length; });
    var h = '<section class="panel"><div class="step-h"><span class="n">6</span><b>' + F.year + '년 ' + F.month + '월 · ' + esc(F.site) + ' 결과</b><span class="hint" style="font-size:12px">인원 현황: ' + esc(F.files.f3 ? "올린 파일 " + F.files.f3.name : (R.fromSaved && F.params.rosterSrc ? F.params.rosterSrc : "포털 재직자 현황")) + '</span>' + (R.fromSaved ? '<span class="badge info">저장된 결과</span>' : '') + '</div>' +
      '<div class="kpis' + (R.nh ? ' kpis6' : '') + '" style="margin:6px 0 12px">' +
      '<div class="kpi"><div class="k">지각</div><div class="v">' + cnt("late") + '<small>건</small></div><div class="s">' + Object.keys(lateP).length + '명</div></div>' +
      '<div class="kpi"><div class="k">출퇴근 체크 누락</div><div class="v">' + mpLive.length + '<small>명</small></div><div class="s">' + cnt("missing") + '일</div></div>' +
      '<div class="kpi"><div class="k">의무 근로시간 미달</div><div class="v">' + cnt("under") + '<small>명</small></div><div class="s">' + (function(){ var b = attBase(F.params, F.year, F.month); return "기준 " + hhm(b.min) + (b.minAuto ? " (자동 · " + b.wd + "일)" : ""); })() + '</div></div>' +
      '<div class="kpi"><div class="k">최대 근로시간 초과</div><div class="v">' + cnt("over") + '<small>명</small></div><div class="s">' + (function(){ var b = attBase(F.params, F.year, F.month); return "기준 " + hhm(b.max) + (b.maxAuto ? " (자동 · " + b.wd + "일)" : ""); })() + '</div></div>' +
      (R.nh ? (function(){ var a = nhStat(R.nh, "night"), b = nhStat(R.nh, "hol"); return '<div class="kpi"><div class="k">야간 근로</div><div class="v">' + a.n + '<small>명</small></div><div class="s">총 ' + hhm(a.tot) + ' · 평균 ' + hhm(a.avg) + '</div></div>' +
        '<div class="kpi"><div class="k">휴(무)일 근로</div><div class="v">' + b.n + '<small>명</small></div><div class="s">총 ' + hhm(b.tot) + ' · 평균 ' + hhm(b.avg) + '</div></div>'; })() : '') + '</div>' +
      '<p class="hint" style="font-size:12px;margin:0 0 10px">확인 후 대상이 아니면 「제외」를 체크하세요. 제외한 건은 저장·분기 집계·대시보드에서 빠집니다. 퇴사·휴직·배우자출산휴가·입사 전·이번 달 제외는 「제외」가 기본으로 체크되어 있습니다. 사업부·직책·입·퇴사는 5번에 올린 인원 현황(없으면 포털 재직자 현황) 기준이며, 사업부 칸을 누르면 고칠 수 있습니다(그 사람의 모든 결과에 적용). 휴직·휴가 현황에 등록된 날은 지각·출퇴근 누락에서 자동 제외합니다.</p>';
    var HELP = {
      under: ["실근로: 출퇴근 현황에서 출근~퇴근 시간에서 휴게시간을 뺀 시간의 합입니다. 휴일 근로도 포함합니다.",
        "부재: 연차·보상휴가·재택근무(금) 등 부재 항목으로 상신한 시간을 모두 더한 값입니다.",
        "과다휴게 보정 후: 실근로와 부재를 더한 값에 과다휴게 보정분(표준 휴게 " + esc(F.params.stdRest || 60) + "분을 넘는 휴게, 본인이 직접 추가한 휴게는 제외)을 더한 최종 값입니다.",
        "기준: 해당 월 의무 근로시간입니다(근무형태·휴직·출퇴근 체크 예외 기간 반영).",
        "미달: 기준에서 과다휴게 보정 후 시간을 뺀, 월 의무 근로시간에 못 미친 시간입니다.",
        "휴직·출퇴근 체크 예외 기간에 해당하는 날은 합산하지 않고 기준에서도 뺍니다."],
      over: ["평일 실근로: 출퇴근 현황에서 근로일로 표시된 날의 출근~퇴근 시간에서 휴게시간을 뺀 시간의 합입니다.",
        "부재: 근로일 중 부재로 표시된 시간의 합입니다.",
        "과다휴게 보정 후: 평일 실근로와 부재를 더한 값에 근로일의 과다휴게 보정분을 더한, 근로일 기준 최종 실근로시간입니다.",
        "기준: 최대 근로시간 산정 기준입니다(휴일·휴무일 근로 제외).",
        "초과: 과다휴게 보정 후 시간이 기준을 넘은 시간입니다(휴일·휴무일 근로 제외).",
        "휴직·출퇴근 체크 예외 기간에 해당하는 날은 합산하지 않고 기준에서도 뺍니다."] };
    var HL = { late: "late", under: "short_h", over: "over_h" };
    function helpBox(k){ return HELP[k] ? '<details class="res-help"><summary>산정 기준 보기</summary><ul>' + HELP[k].map(function(t){ var i = t.indexOf(":"); return '<li>' + (i > 0 ? '<b>' + t.slice(0, i) + '</b>' + t.slice(i) : t) + '</li>'; }).join("") + '</ul></details>' : ''; }
    ["late", "missing", "under", "over"].forEach(function(k){
      var d = RES_DEF[k], rows = R[k];
      h += '<details class="res-sec"' + (rows.length ? " open" : "") + '><summary><b>' + d[0] + '</b> <span class="hint">' + (k === "missing" ? mpLive.length + '명 · ' + cnt("missing") + '일 (전체 ' + rows.length + '건 · 제외 ' + rows.filter(isEx).length + ') · 토·일·공휴일·휴무일, 부재 ' + esc(F.params.excludeLeaveHours || 6) + '시간 이상인 날, 출퇴근 체크 예외자는 처음부터 뺐습니다' : rows.length + '건 · 제외 ' + rows.filter(isEx).length) + '</span></summary>' + helpBox(k) + '<div class="tbl-box" style="max-height:420px"><table class="rec compact res-t"><thead><tr>' + d[1].map(function(cc){ return '<th>' + cc[0] + '</th>'; }).join("") + '<th>제외</th></tr></thead><tbody>' +
        (rows.length ? rows.map(function(r){ return '<tr class="' + (isEx(r) ? "ended" : "") + '">' + d[1].map(function(cc){ var cl = [cc[2] === "h" ? "n" : "", HL[k] === cc[1] ? "hl" : "", cc[1] === "org" && w ? "org-ed" : ""].filter(Boolean).join(" ");
          return '<td' + (cl ? ' class="' + cl + '"' : '') + (cc[1] === "org" && w ? ' data-org="' + esc(r.name) + '" title="눌러서 사업부 수정(이 사람의 모든 결과에 적용)"' : '') + '>' + esc(resVal(r, cc)) + '</td>'; }).join("") + '<td><input type="checkbox" data-ex="' + esc(r.k) + '"' + (isEx(r) ? " checked" : "") + (w ? "" : " disabled") + '></td></tr>'; }).join("") : '<tr><td colspan="' + (d[1].length + 1) + '" class="hint">대상이 없습니다.</td></tr>') +
        '</tbody></table></div></details>';
    });
    var NH = R.nh;
    function nhTbl(heads, rows, cells){ return '<div class="tbl-box" style="max-height:420px"><table class="rec compact res-t"><thead><tr>' + heads.map(function(x){ return '<th>' + x + '</th>'; }).join("") + '</tr></thead><tbody>' + (rows.length ? rows.map(function(r){ return '<tr>' + cells(r).map(function(v, i){ return '<td' + (i === cells(r).length - 1 ? ' class="hl"' : '') + (i === 1 && w ? ' class="org-ed" data-org="' + esc(r.name) + '" title="눌러서 사업부 수정(이 사람의 모든 결과에 적용)"' : '') + '>' + esc(v) + '</td>'; }).join("") + '</tr>'; }).join("") : '<tr><td colspan="' + heads.length + '" class="hint">대상이 없습니다.</td></tr>') + '</tbody></table></div>'; }
    if (NH){ var NS = nhStat(NH, "night"), HS = nhStat(NH, "hol");
      h += '<details class="res-sec"><summary><b>야간 근로</b> <span class="hint">' + NS.n + '명 · 총 ' + hhm(NS.tot) + ' · 평균 ' + hhm(NS.avg) + ' (1인당) — 위반 판단과 별개인 참고 집계</span></summary>' +
        '<details class="res-help"><summary>산정 기준 보기</summary><ul><li><b>야간 근로</b>: 출근~퇴근 구간 중 22:00~06:00에 해당하는 시간입니다(휴게 시각은 출퇴근 현황에 없어 빼지 않았습니다). 근로일·휴(무)일 모두 포함합니다.</li><li>휴직·출퇴근 체크 예외 기간도 기록이 있으면 그대로 집계합니다.</li></ul></details>' +
        nhTbl(["성명", "사업부", "부서", "직책", "야간 근로일수", "야간 근로시간"], NS.people, function(q){ return [q.name, q.org || "", q.dept || "", q.pos || "", q.night_days, hhm(q.night_h)]; }) +
        (NS.rows.length ? '<details class="res-help"><summary>날짜별 명단 ' + NS.rows.length + '건</summary>' + nhTbl(["성명", "사업부", "부서", "직책", "날짜", "구분", "출근", "퇴근", "야간 근로"], NS.rows, function(r){ return [r.name, r.org || "", r.dept || "", r.pos || "", r.date, r.kind, r.cin, r.cout, hhm(r.night_h)]; }) + '</details>' : '') + '</details>';
      h += '<details class="res-sec"><summary><b>휴(무)일 근로</b> <span class="hint">' + HS.n + '명 · 총 ' + hhm(HS.tot) + ' · 평균 ' + hhm(HS.avg) + ' (1인당) — 위반 판단과 별개인 참고 집계</span></summary>' +
        '<details class="res-help"><summary>산정 기준 보기</summary><ul><li><b>휴(무)일 근로</b>: 근로일이 아닌 날(토·일·공휴일, 근무일구분이 휴일·휴무인 날, 고정근무자의 휴무 요일)의 출근~퇴근 시간에서 휴게시간을 뺀 시간입니다.</li><li>휴직·출퇴근 체크 예외 기간도 기록이 있으면 그대로 집계합니다.</li></ul></details>' +
        nhTbl(["성명", "사업부", "부서", "직책", "휴(무)일 근로일수", "휴(무)일 근로시간"], HS.people, function(q){ return [q.name, q.org || "", q.dept || "", q.pos || "", q.hol_days, hhm(q.hol_h)]; }) +
        (HS.rows.length ? '<details class="res-help"><summary>날짜별 명단 ' + HS.rows.length + '건</summary>' + nhTbl(["성명", "사업부", "부서", "직책", "날짜", "구분", "출근", "퇴근", "휴게", "휴(무)일 근로"], HS.rows, function(r){ return [r.name, r.org || "", r.dept || "", r.pos || "", r.date, r.kind, r.cin, r.cout, r.rest, hhm(r.hol_h)]; }) + '</details>' : '') + '</details>'; }
    if (R.rest.length) h += '<details class="res-sec"><summary><b>과다 휴게시간 보정 확인</b> <span class="hint">' + R.rest.length + '건 — 표준 휴게(' + esc(F.params.stdRest) + '분)를 넘는 휴게는 근로시간으로 되돌려 미달·초과를 판단합니다. 본인이 직접 추가한 휴게는 체크하면 보정에서 뺍니다.</span></summary><div class="tbl-box" style="max-height:360px"><table class="rec compact res-t"><thead><tr><th>성명</th><th>근무일</th><th>휴게시간</th><th>보정분</th><th>본인 추가(보정 안 함)</th></tr></thead><tbody>' +
      R.rest.map(function(r){ return '<tr><td>' + esc(r.name) + '</td><td>' + esc(r.date) + '</td><td>' + esc(r.rest) + '</td><td>' + hhmm(r.excess) + '</td><td><input type="checkbox" data-rs="' + esc(r.k) + '"' + (F.restSelf[r.k] ? " checked" : "") + '></td></tr>'; }).join("") + '</tbody></table></div></details>';
    h += '<div class="modal-actions" style="margin-top:14px"><button class="btn sm ghost" id="resXlsx" style="margin-right:auto">결과 엑셀 내려받기</button>' + (w ? (function(){ var pv = ATT.months.filter(function(m){ return m.year === F.year && m.month === F.month && m.site === F.site; })[0], nv = pv ? Math.max(verList(pv).length, 1) + 1 : 1;
        return '<span class="hint" style="font-size:12px">저장할 때마다 「저장 이력」에 버전으로 쌓입니다' + (R.fromSaved ? "" : " · 올린 원본 파일도 함께 보관합니다") + '.</span>' +
          '<input id="verName" placeholder="버전 이름 (예: ' + nv + '차 저장, 정정 반영 최종)" style="min-width:220px;padding:7px 10px;border:1px solid var(--line);border-radius:8px;font-family:inherit">' +
          '<label style="display:flex;align-items:center;gap:5px;font-size:13px;white-space:nowrap"><input type="checkbox" id="verFinal"> 최종으로 지정</label><button class="btn primary" id="saveMonth">저장</button>'; })() : '') + '</div></section>';
    host.innerHTML = h;
    if (keepV){ var ds = $all("details", host), bx = $all(".tbl-box", host); ds.forEach(function(d, i){ if (i < keepV.open.length) d.open = keepV.open[i]; }); bx.forEach(function(b, i){ if (keepV.sc[i]){ b.scrollTop = keepV.sc[i][0]; b.scrollLeft = keepV.sc[i][1]; } }); window.scrollTo(0, keepV.y); }
    $all("[data-ex]", host).forEach(function(cb){ cb.onchange = function(){ F.ex[cb.dataset.ex] = cb.checked; drawResult(c); }; });
    $all("[data-org]", host).forEach(function(td){ td.onclick = function(){ if (td.querySelector("input")) return; var name = td.dataset.org, old = td.textContent, inp = document.createElement("input");
      inp.value = old; inp.className = "org-in"; td.textContent = ""; td.appendChild(inp); inp.focus(); inp.select(); var done = false;
      function fin(save){ if (done) return; done = true; var v = inp.value.trim(); if (!save || v === old){ td.textContent = old; return; }
        F.orgEdit = F.orgEdit || {}; F.orgEdit[name] = v;
        ["late", "missing", "under", "over"].forEach(function(k){ R[k].forEach(function(r){ if (r.name === name) r.org = v; }); });
        if (R.nh) R.nh.rows.concat(R.nh.people).forEach(function(r){ if (r.name === name) r.org = v; });
        toast(name + " 님 사업부를 「" + v + "」(으)로 바꿨습니다. 저장하면 반영됩니다."); drawResult(c); }
      inp.onkeydown = function(e){ if (e.key === "Enter"){ e.preventDefault(); fin(true); } else if (e.key === "Escape") fin(false); };
      inp.onblur = function(){ fin(true); }; }; });
    $all("[data-mday]", host).forEach(function(b){ b.onclick = function(){ var r = R.missing.filter(function(x){ return x.k === b.dataset.mday; })[0]; if (r){ F.ex[r.k] = !isEx(r); drawResult(c); } }; });
    $all("[data-mex]", host).forEach(function(cb){ cb.onchange = function(){ R.missing.forEach(function(r){ if (r.name === cb.dataset.mex) F.ex[r.k] = cb.checked; }); drawResult(c); }; });
    $all("[data-rs]", host).forEach(function(cb){ cb.onchange = function(){ F.restSelf[cb.dataset.rs] = cb.checked; F.result = computeAll(); drawResult(c); }; });
    $("#resXlsx").onclick = function(){ resultXlsx(R, F.year + "-" + pad(F.month) + "_" + F.site); };
    if ($("#saveMonth")) $("#saveMonth").onclick = function(){ saveMonth(c, this); };
  }
  // 야간(night)·휴(무)일(hol) 집계: 인원 · 총 시간 · 1인 평균
  function nhStat(NH, kind){ var hk = kind + "_h", people = (NH.people || []).filter(function(q){ return q[hk] > 0; }), rows = (NH.rows || []).filter(function(r){ return r[hk] > 0; }), tot = 0;
    people.forEach(function(q){ tot += q[hk]; }); return { n: people.length, tot: r2(tot), avg: people.length ? r2(tot / people.length) : 0, people: people, rows: rows }; }
  function resultXlsx(R, label){
    if (!window.XLSX){ alert("엑셀 도구를 불러오지 못했습니다."); return; }
    var wb = XLSX.utils.book_new();
    ["late", "missing", "under", "over"].forEach(function(k){ var d = RES_DEF[k];
      var aoa = [d[1].map(function(cc){ return cc[0]; }).concat(["제외"])].concat(R[k].map(function(r){ return d[1].map(function(cc){ return resVal(r, cc); }).concat([isEx(r) ? "제외" : ""]); }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), d[0].slice(0, 30)); });
    if (R.nh){ var xa = nhStat(R.nh, "night"), xb = nhStat(R.nh, "hol");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["야간 근로 " + xa.n + "명 · 총 " + hhm(xa.tot) + " · 평균 " + hhm(xa.avg)], ["성명", "사업부", "부서", "직책", "야간 근로일수", "야간 근로시간"]].concat(xa.people.map(function(q){ return [q.name, q.org || "", q.dept || "", q.pos || "", q.night_days, hhm(q.night_h)]; }))), "야간 근로 사람별");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["성명", "사업부", "부서", "직책", "날짜", "구분", "출근", "퇴근", "야간 근로"]].concat(xa.rows.map(function(r){ return [r.name, r.org || "", r.dept || "", r.pos || "", r.date, r.kind, r.cin, r.cout, hhm(r.night_h)]; }))), "야간 근로 날짜별");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["휴(무)일 근로 " + xb.n + "명 · 총 " + hhm(xb.tot) + " · 평균 " + hhm(xb.avg)], ["성명", "사업부", "부서", "직책", "휴(무)일 근로일수", "휴(무)일 근로시간"]].concat(xb.people.map(function(q){ return [q.name, q.org || "", q.dept || "", q.pos || "", q.hol_days, hhm(q.hol_h)]; }))), "휴일 근로 사람별");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["성명", "사업부", "부서", "직책", "날짜", "구분", "출근", "퇴근", "휴게", "휴(무)일 근로"]].concat(xb.rows.map(function(r){ return [r.name, r.org || "", r.dept || "", r.pos || "", r.date, r.kind, r.cin, r.cout, r.rest, hhm(r.hol_h)]; }))), "휴일 근로 날짜별"); }
    XLSX.writeFile(wb, "근태 점검 결과_" + label + ".xlsx"); logp("att.violations", "export", "자동 필터링 " + label);
  }
  /* ---------- v39: 저장 이력 (버전) ----------
     같은 연·월·사업장 결과를 저장할 때마다 버전으로 쌓는다. 버전 내용은 portal-files 버킷(att/ver/…json)에 두고,
     portal_att_months 한 행에는 대표 버전(최종, 없으면 가장 최근 저장본)의 결과와 버전 목록(params.versions)을 둔다.
     대시보드·조치 대상 목록·메일은 지금처럼 이 행(= 대표 버전)을 읽는다. */
  function fmtAt(x){ var d = new Date(x || ""); return isNaN(d) ? String(x || "").slice(0, 16) : ymd(d) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes()); }
  function verList(m){ return (m && m.params && m.params.versions) || []; }
  function verPath(y, mo, site, id){ return "att/ver/" + y + "/" + pad(mo) + "/site" + Math.max(0, sites().indexOf(site)) + "/" + id + ".json"; }
  function verClean(p){ var o = Object.assign({}, p || {}); delete o.versions; delete o.repId; delete o.finalId; return o; }
  function verData(d){ return { params: verClean(d.params), late: d.late || [], missing: d.missing || [], under: d.under || [], over: d.over || [] }; }
  function verCounts(d){ var mp = {}; live(d.missing).forEach(function(r){ mp[r.name] = 1; }); return { late: live(d.late).length, missing: live(d.missing).length, missP: Object.keys(mp).length, under: live(d.under).length, over: live(d.over).length }; }
  async function verPut(path, obj){ var up = await sb.storage.from(BUCKET).upload(path, new Blob([JSON.stringify(obj)], { type: "application/json" }), { upsert: true, contentType: "application/json" }); return up.error; }
  async function verGet(m, v){ if ((m.params && m.params.repId === v.id) || !verList(m).length) return verData(m); var r = await sb.storage.from(BUCKET).download(v.path); if (r.error) throw r.error; return JSON.parse(await r.data.text()); }
  // 버전 기능 이전에 저장된 결과를 첫 버전(「기존 저장본」)으로 보관
  async function verLegacy(m){
    if (!m || verList(m).length) return verList(m).slice();
    var id = "v" + (Date.parse(m.saved_at || "") || (Date.now() - 1000)), path = verPath(m.year, m.month, m.site, id), err = await verPut(path, verData(m));
    if (err) throw err;
    return [{ id: id, name: "기존 저장본", at: m.saved_at || "", by: m.saved_by || "", path: path, counts: verCounts(m) }];
  }
  async function verWriteRow(m, vers, rep, repData){
    var fin = vers.filter(function(v){ return v.final; })[0];
    var rec = { params: Object.assign({}, repData.params, { versions: vers, repId: rep.id, finalId: fin ? fin.id : null }), late: repData.late, missing: repData.missing, under: repData.under, over: repData.over };
    var r = await sb.from("portal_att_months").update(rec).eq("id", m.id).select("*");
    if (r.error || !r.data || !r.data.length) throw new Error(errMsg(r));
    ATT.months = ATT.months.map(function(x){ return x.id === m.id ? r.data[0] : x; }); return r.data[0];
  }
  async function verSetFinal(m, vid, on){
    var vers = (await verLegacy(m)).map(function(v){ return Object.assign({}, v, { final: on ? v.id === vid : false }); });
    var fin = vers.filter(function(v){ return v.final; })[0], rep = fin || vers[vers.length - 1];
    return verWriteRow(m, vers, rep, await verGet(m, rep));
  }
  async function verDelete(m, vid){
    var vers = verList(m), v = vers.filter(function(x){ return x.id === vid; })[0]; if (!v) return m;
    var rm = await sb.storage.from(BUCKET).remove([v.path]); if (rm.error) throw rm.error;
    var rest = vers.filter(function(x){ return x.id !== vid; }), fin = rest.filter(function(x){ return x.final; })[0], rep = fin || rest[rest.length - 1];
    return verWriteRow(m, rest, rep, await verGet(m, rep));
  }
  async function saveMonth(c, btn){
    var R = F.result, p = F.params;
    if (!R.fromSaved) p.rosterSrc = F.files.f3 ? "자동 필터링에 올린 " + F.files.f3.name + " (" + F.files.f3.staff.length + "명)" : "포털 재직자 현황(" + todayStr() + " 기준)";
    if (!R.fromSaved){ var ab0 = attBase(p, F.year, F.month); p.baseUsed = { workdays: ab0.wd, min: ab0.min, max: ab0.max, auto: ab0.minAuto || ab0.maxAuto }; }
    var prev = ATT.months.filter(function(m){ return m.year === F.year && m.month === F.month && m.site === F.site; })[0];
    var asFinal = !!($("#verFinal") && $("#verFinal").checked), vname = ($("#verName") && $("#verName").value.trim()) || "";
    btn.disabled = true; btn.textContent = "저장 중…";
    function fail(msg){ alert(msg); btn.disabled = false; btn.textContent = "저장"; }
    var files = (prev && prev.files) || [], siteIdx = Math.max(0, sites().indexOf(F.site));
    for (var k in F.files){
      var fl = F.files[k]; if (!fl || !fl.file) continue;
      var ext = (fl.name.split(".").pop() || "xlsx").toLowerCase().replace(/[^a-z0-9]/g, "");
      var path = "att/" + F.year + "/" + pad(F.month) + "/site" + siteIdx + "/" + k + "-" + Date.now() + "." + ext;
      var up = await sb.storage.from(BUCKET).upload(path, fl.file, { upsert: false });
      if (up.error){ fail("원본 파일을 보관하지 못했습니다: " + up.error.message); return; }
      files = files.concat([{ kind: k === "f1" ? "출퇴근 현황" : "근로시간 현황", path: path, name: fl.name, size: fl.file.size, at: new Date().toISOString(), by: me.email }]);
      fl.file = null;
    }
    function pack(k){ return R[k].map(function(r){ var o = Object.assign({}, r); o.ex = isEx(r); delete o.exd; return o; }); }
    if (!R.fromSaved){ if (R.nh) p.nh = R.nh; else delete p.nh; }
    var data = { params: verClean(p), late: pack("late"), missing: pack("missing"), under: pack("under"), over: pack("over") };
    try { var vers = await verLegacy(prev); } catch(e){ fail("이전 저장본을 이력으로 보관하지 못했습니다: " + (e.message || e)); return; }
    var id = "v" + Date.now(), vpath = verPath(F.year, F.month, F.site, id), err = await verPut(vpath, data);
    if (err){ fail("버전을 저장하지 못했습니다: " + err.message); return; }
    var ver = { id: id, name: vname || (vers.length + 1) + "차 저장", at: new Date().toISOString(), by: me.email, path: vpath, counts: verCounts(data) };
    if (asFinal) vers.forEach(function(v){ v.final = false; }), ver.final = true;
    vers = vers.concat([ver]);
    var fin = vers.filter(function(v){ return v.final; })[0], rep = fin || ver, repData = rep === ver ? data : verData(prev);
    var rec = { year: F.year, month: F.month, site: F.site, params: Object.assign({}, repData.params, { versions: vers, repId: rep.id, finalId: fin ? fin.id : null }), late: repData.late, missing: repData.missing, under: repData.under, over: repData.over, files: files, saved_by: me.email, saved_at: new Date().toISOString() };
    var r = await sb.from("portal_att_months").upsert(rec, { onConflict: "year,month,site" }).select("*");
    btn.disabled = false; btn.textContent = "저장";
    if (r.error || !r.data || !r.data.length){ alert("저장하지 못했습니다: " + errMsg(r)); return; }
    ATT.months = ATT.months.filter(function(m){ return !(m.year === F.year && m.month === F.month && m.site === F.site); }).concat([r.data[0]]);
    var keepParams = Object.assign({}, p); delete keepParams.workdays; delete keepParams.minHours; delete keepParams.maxHours; delete keepParams.excludeMonth; delete keepParams.holidays; delete keepParams.holYm; delete keepParams.rosterSrc; delete keepParams.nh; delete keepParams.baseUsed;
    saveSetting("params", keepParams);
    loadSavedMonth(Object.assign({}, r.data[0], data, { params: Object.assign({}, data.params, { versions: vers }) })); F.verId = id; violQ = quarterOf(F.year, F.month); logp("att.violations", "month", F.year + "-" + F.month + " " + F.site + " · " + ver.name + (asFinal ? " (최종)" : ""));
    toast("「" + ver.name + "」으로 저장했습니다." + (rep === ver ? (asFinal ? " 최종으로 지정되어 대시보드에 반영됩니다." : " 최종 지정 전까지 가장 최근 저장본으로 대시보드에 반영됩니다.") : " 대시보드에는 최종으로 지정한 「" + rep.name + "」이 계속 표시됩니다."));
    vFilter(c);
  }

  var HV = { y: null, m: null, site: "", open: null, data: null };
  function vHist(c){
    var host = $("#vb"), w = can("att.violations", "write"), e = can("att.violations", "edit");
    var list = ATT.months.slice().sort(function(a, b){ return b.year - a.year || b.month - a.month || a.site.localeCompare(b.site); });
    if (HV.y == null && list.length){ HV.y = list[0].year; HV.m = list[0].month; HV.site = list[0].site; }
    var ys = {}; list.forEach(function(m){ ys[m.year] = 1; });
    var cur = list.filter(function(m){ return m.year === HV.y && m.month === HV.m && m.site === HV.site; })[0];
    var vers = cur ? verList(cur) : [], legacy = cur && !vers.length;
    if (legacy) vers = [{ id: "_legacy", name: "기존 저장본 (저장 이력 기능 이전)", at: cur.saved_at, by: cur.saved_by, counts: verCounts(cur), final: false }];
    var repId = cur && cur.params ? (cur.params.repId || "_legacy") : null;
    var h = '<p class="hint" style="font-size:12.5px;margin:0 0 12px">자동 필터링에서 「저장」할 때마다 버전이 쌓입니다. 대상자 제외·보정 후 다시 저장해도 이전 버전이 그대로 남고, 언제든 조회하거나 자동 필터링으로 다시 열 수 있습니다. <b>최종</b>으로 지정한 버전(없으면 가장 최근 저장본)이 대시보드·조치 대상 목록·메일 발송에 쓰입니다.</p>' +
      '<section class="panel" style="margin-top:0"><div class="rec-tools dash-f">' +
      '<label>연도<select id="hY">' + Object.keys(ys).sort().reverse().map(function(y){ return '<option' + (+y === HV.y ? " selected" : "") + '>' + y + '</option>'; }).join("") + (list.length ? "" : "<option>-</option>") + '</select></label>' +
      '<label>월<select id="hM">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(function(mo){ var has = list.some(function(m){ return m.year === HV.y && m.month === mo; }); return '<option value="' + mo + '"' + (mo === HV.m ? " selected" : "") + '>' + mo + '월' + (has ? " ●" : "") + '</option>'; }).join("") + '</select></label>' +
      '<label>사업장<select id="hS">' + sites().map(function(s){ return '<option' + (s === HV.site ? " selected" : "") + '>' + esc(s) + '</option>'; }).join("") + '</select></label>' +
      '<span class="grow"></span><span class="hint" style="font-size:12px">● 저장된 결과가 있는 달</span></div>' +
      '<div class="scrollx"><table class="dt"><thead><tr><th>버전명</th><th>저장일시</th><th>저장한 사람</th><th>지각(건)</th><th>출퇴근 누락(명·일)</th><th>의무근로 미달(명)</th><th>최대근로 초과(명)</th><th>최종</th><th>작업</th></tr></thead><tbody>' +
      (cur ? vers.slice().reverse().map(function(v){ var isRep = v.id === repId, ct = v.counts || {};
        return '<tr' + (HV.open === v.id ? ' class="sel"' : '') + '><td class="tl"><b>' + esc(v.name) + '</b>' + (isRep ? ' <span class="bdg ' + (v.final ? "ok" : "neu") + '">대시보드 반영</span>' : '') + '</td><td>' + esc(fmtAt(v.at)) + '</td><td>' + esc(v.by || "") + '</td>' +
          '<td>' + (ct.late || 0) + '</td><td>' + (ct.missP || 0) + '명 · ' + (ct.missing || 0) + '일</td><td>' + (ct.under || 0) + '</td><td>' + (ct.over || 0) + '</td>' +
          '<td>' + (v.final ? '<span class="bdg ok">최종</span>' : '') + '</td><td class="acts"><button class="btn sm" data-hv="' + v.id + '">조회</button>' +
          (w ? (v.final ? '<button class="btn sm ghost" data-hunf="' + v.id + '">최종 해제</button>' : '<button class="btn sm" data-hfin="' + v.id + '">최종으로 지정</button>') : '') +
          (w ? '<button class="btn sm ghost" data-hedit="' + v.id + '">자동 필터링에서 열기</button>' : '') +
          (e && !isRep && v.id !== "_legacy" ? '<button class="btn sm ghost" data-hdel="' + v.id + '" style="color:var(--danger-700)">삭제</button>' : '') + '</td></tr>'; }).join("")
        : '<tr><td colspan="9" class="z" style="padding:18px">' + (HV.y ? HV.y + '년 ' + HV.m + '월 ' + esc(HV.site) + '에 ' : '') + '저장된 결과가 없습니다.</td></tr>') + '</tbody></table></div></section><div id="hDetail"></div>';
    host.innerHTML = h;
    function re(){ HV.open = null; HV.data = null; vHist(c); }
    $("#hY").onchange = function(ev){ HV.y = +ev.target.value; re(); };
    $("#hM").onchange = function(ev){ HV.m = +ev.target.value; re(); };
    $("#hS").onchange = function(ev){ HV.site = ev.target.value; re(); };
    function vOf(id){ return vers.filter(function(v){ return v.id === id; })[0]; }
    async function dataOf(id){ return id === "_legacy" ? verData(cur) : verGet(cur, vOf(id)); }
    $all("[data-hv]", host).forEach(function(b){ b.onclick = async function(){ b.disabled = true; try { HV.data = await dataOf(b.dataset.hv); HV.open = b.dataset.hv; vHist(c); var d = $("#hDetail"); if (d) d.scrollIntoView({ behavior: "smooth" }); } catch(err){ b.disabled = false; alert("이 버전을 불러오지 못했습니다: " + (err.message || err)); } }; });
    async function setF(id, on, b){ b.disabled = true; try { await verSetFinal(cur, id === "_legacy" ? null : id, on); if (id === "_legacy" && on){ var m2 = ATT.months.filter(function(x){ return x.id === cur.id; })[0]; await verSetFinal(m2, verList(m2)[0].id, true); }
        logp("att.violations", "month", HV.y + "-" + HV.m + " " + HV.site + " · " + (vOf(id) || {}).name + (on ? " 최종 지정" : " 최종 해제")); toast(on ? "최종으로 지정했습니다. 대시보드에 이 버전이 반영됩니다." : "최종 지정을 해제했습니다. 가장 최근 저장본이 대시보드에 반영됩니다."); HV.open = null; HV.data = null; vHist(c); }
      catch(err){ b.disabled = false; alert("바꾸지 못했습니다: " + (err.message || err)); } }
    $all("[data-hfin]", host).forEach(function(b){ b.onclick = function(){ setF(b.dataset.hfin, true, b); }; });
    $all("[data-hunf]", host).forEach(function(b){ b.onclick = function(){ setF(b.dataset.hunf, false, b); }; });
    $all("[data-hedit]", host).forEach(function(b){ b.onclick = async function(){ b.disabled = true; try { var d = await dataOf(b.dataset.hedit); F.year = cur.year; F.month = cur.month; F.site = cur.site; loadSavedMonth(Object.assign({}, cur, d, { params: Object.assign({}, d.params, { versions: verList(cur) }) })); F.verId = b.dataset.hedit; location.hash = "#/c/att/violations/filter"; } catch(err){ b.disabled = false; alert("불러오지 못했습니다: " + (err.message || err)); } }; });
    $all("[data-hdel]", host).forEach(function(b){ b.onclick = async function(){ var v = vOf(b.dataset.hdel); if (!confirm("「" + v.name + "」 버전을 삭제할까요? 되돌릴 수 없습니다.")) return; b.disabled = true;
      try { await verDelete(cur, v.id); logp("att.violations", "month", HV.y + "-" + HV.m + " " + HV.site + " · " + v.name + " 삭제"); re(); } catch(err){ b.disabled = false; alert("삭제하지 못했습니다: " + (err.message || err)); } }; });
    if (HV.open && HV.data) histDetail(vOf(HV.open), HV.data);
  }
  function histDetail(v, d){
    var box = $("#hDetail"); if (!box || !v) return;
    var label = HV.y + "-" + pad(HV.m) + " " + HV.site + " · " + v.name;
    box.innerHTML = '<section class="panel"><div class="panel-head"><div><h2 style="font-size:15px">' + esc(label) + '</h2><div class="desc">' + esc(fmtAt(v.at)) + ' · ' + esc(v.by || "") + (d.params && d.params.rosterSrc ? ' · 인원 현황: ' + esc(d.params.rosterSrc) : '') + ' · 제외 처리된 항목은 뺀 최종 명단입니다.</div></div><div style="display:flex;gap:6px"><button class="btn sm" id="hX">엑셀 다운로드</button><button class="btn sm ghost" id="hC">닫기</button></div></div>' +
      ["late", "missing", "under", "over"].map(function(k){ var df = RES_DEF[k], rows = live(d[k]), exN = (d[k] || []).length - rows.length;
        return '<h3 style="font-size:14px;margin:16px 0 6px">' + df[0] + ' <span class="hint" style="font-weight:400">' + rows.length + '건' + (exN ? ' · 제외 ' + exN + '건' : '') + '</span></h3><div class="tbl-box" style="max-height:360px"><table class="dt"><thead><tr>' + df[1].map(function(cc){ return '<th>' + cc[0] + '</th>'; }).join("") + '</tr></thead><tbody>' +
          (rows.length ? rows.map(function(r){ return '<tr>' + df[1].map(function(cc){ return '<td>' + esc(resVal(r, cc)) + '</td>'; }).join("") + '</tr>'; }).join("") : '<tr><td colspan="' + df[1].length + '" class="z">없음</td></tr>') + '</tbody></table></div>'; }).join("") + '</section>';
    $("#hC").onclick = function(){ HV.open = null; HV.data = null; box.innerHTML = ""; };
    $("#hX").onclick = function(){ var wb = XLSX.utils.book_new();
      ["late", "missing", "under", "over"].forEach(function(k){ var df = RES_DEF[k]; XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([df[1].map(function(cc){ return cc[0]; })].concat(live(d[k]).map(function(r){ return df[1].map(function(cc){ return resVal(r, cc); }); }))), df[0].slice(0, 30)); });
      XLSX.writeFile(wb, "근태 저장 이력_" + label.replace(/[\\/:*?"<>|]/g, "") + ".xlsx"); logp("att.violations", "export", "저장 이력 " + label); };
  }

  /* ---------- 원본 데이터 ---------- */
  function vRaw(c){
    var host = $("#vb"), list = ATT.months.slice().sort(function(a, b){ return b.year - a.year || b.month - a.month || a.site.localeCompare(b.site); });
    var rows = []; list.forEach(function(m){ (m.files || []).forEach(function(f){ rows.push({ m: m, f: f }); }); });
    host.innerHTML = '<div class="hint" style="font-size:12.5px;margin-bottom:12px">자동 필터링에서 「월 결과 저장」할 때 올린 원본 엑셀을 그대로 보관합니다. 권한이 있는 사람만 내려받을 수 있습니다.</div>' +
      '<div class="tbl-box"><table class="rec compact"><thead><tr><th>연월</th><th>사업장</th><th>종류</th><th>원본 파일명</th><th>크기</th><th>올린 사람</th><th>올린 날짜</th><th></th></tr></thead><tbody>' +
      (rows.length ? rows.map(function(x, i){ return '<tr><td>' + x.m.year + '-' + pad(x.m.month) + '</td><td>' + esc(x.m.site) + '</td><td>' + esc(x.f.kind) + '</td><td>' + esc(x.f.name) + '</td><td class="n">' + Math.round((x.f.size || 0) / 1024) + ' KB</td><td>' + esc(x.f.by || "") + '</td><td>' + esc(String(x.f.at || "").slice(0, 10)) + '</td><td><button class="btn sm" data-dl="' + i + '">내려받기</button></td></tr>'; }).join("")
        : '<tr><td colspan="8" class="hint" style="padding:18px">보관된 원본 파일이 없습니다.</td></tr>') + '</tbody></table></div>' +
      '<h3 style="margin:22px 0 8px;font-size:15px">저장된 월별 결과</h3><div class="tbl-box"><table class="rec compact"><thead><tr><th>연월</th><th>사업장</th><th>지각(건)</th><th>누락(건)</th><th>미달(명)</th><th>초과(명)</th><th>저장</th><th></th></tr></thead><tbody>' +
      (list.length ? list.map(function(m){ return '<tr><td>' + m.year + '-' + pad(m.month) + '</td><td>' + esc(m.site) + '</td><td class="n">' + live(m.late).length + '</td><td class="n">' + live(m.missing).length + '</td><td class="n">' + live(m.under).length + '</td><td class="n">' + live(m.over).length + '</td><td>' + esc(String(m.saved_at || "").slice(0, 10)) + ' ' + esc(m.saved_by || "") + '</td><td><button class="btn sm" data-open-m="' + m.id + '">결과 보기</button>' + (can("att.violations", "edit") ? ' <button class="btn sm danger" data-del-m="' + m.id + '">삭제</button>' : '') + '</td></tr>'; }).join("")
        : '<tr><td colspan="8" class="hint" style="padding:18px">저장된 결과가 없습니다.</td></tr>') + '</tbody></table></div>';
    $all("[data-dl]", host).forEach(function(b){ b.onclick = async function(){ var x = rows[+b.dataset.dl]; var r = await sb.storage.from(BUCKET).createSignedUrl(x.f.path, 120, { download: x.f.name }); if (r.error){ alert("내려받지 못했습니다: " + r.error.message); return; } window.open(r.data.signedUrl, "_blank"); }; });
    $all("[data-open-m]", host).forEach(function(b){ b.onclick = function(){ var m = ATT.months.filter(function(x){ return x.id === b.dataset.openM; })[0]; F.year = m.year; F.month = m.month; F.site = m.site; loadSavedMonth(m); location.hash = "#/c/att/violations/filter"; }; });
    $all("[data-del-m]", host).forEach(function(b){ b.onclick = async function(){
      var m = ATT.months.filter(function(x){ return x.id === b.dataset.delM; })[0];
      if (!confirm(m.year + "년 " + m.month + "월 " + m.site + " 저장 결과를 삭제할까요? 보관된 원본 파일 " + (m.files || []).length + "개도 함께 지웁니다.")) return;
      if ((m.files || []).length){ var rm = await sb.storage.from(BUCKET).remove(m.files.map(function(f){ return f.path; })); if (rm.error){ alert("원본 파일을 지우지 못했습니다: " + rm.error.message); return; } }
      var r = await sb.from("portal_att_months").delete().eq("id", m.id).select("id");
      if (r.error || !r.data || !r.data.length){ alert("삭제하지 못했습니다: " + errMsg(r)); return; }
      ATT.months = ATT.months.filter(function(x){ return x.id !== m.id; }); vRaw(c); }; });
  }

  /* ---------- 조치 대상 목록 (분기 집계 + 포함 여부) ---------- */
  function aggregateQuarter(q, site){
    var per = {};
    qMonths(q).forEach(function(ym){
      ATT.months.filter(function(m){ return m.year === ym[0] && m.month === ym[1] && (!site || m.site === site); }).forEach(function(m){
        function P(r){ var x = per[r.name] = per[r.name] || { name: r.name, dept: r.dept || "", email: r.email || "", site: m.site, late: 0, short_h: 0, missing: 0, over: 0, months: {} }; if (!x.email && r.email) x.email = r.email; if (!x.dept && r.dept) x.dept = r.dept; var mm = x.months[ym[1]] = x.months[ym[1]] || { late: 0, short_h: 0 }; return [x, mm]; }
        live(m.late).forEach(function(r){ var a = P(r); a[0].late++; a[1].late++; });
        live(m.missing).forEach(function(r){ P(r)[0].missing++; });
        live(m.under).forEach(function(r){ var a = P(r); a[0].short_h = Math.round((a[0].short_h + (+r.short_h || 0)) * 100) / 100; a[1].short_h = Math.round((a[1].short_h + (+r.short_h || 0)) * 100) / 100; });
        live(m.over).forEach(function(r){ P(r)[0].over++; });
      });
    });
    return per;
  }
  async function syncQuarter(c, q, site){
    var per = aggregateQuarter(q, site), key = "att.violations", recs = S.recs[key], n = 0, u = 0;
    var names = Object.keys(per).filter(function(k){ return per[k].late > 0 || per[k].short_h > 0; });
    for (var i = 0; i < names.length; i++){
      var a = per[names[i]], x = recs.filter(function(y){ return y.data.quarter === q && y.data.name === a.name; })[0];
      var auto = { late: a.late, short_h: a.short_h, missing: a.missing, months: a.months, site: a.site, synced_at: new Date().toISOString() };
      if (x){
        var d = Object.assign({}, x.data, { late: a.late, short_h: a.short_h, missing: a.missing, auto: auto });
        if (!d.email && a.email) d.email = a.email; if (!d.dept && a.dept) d.dept = a.dept;
        var r = await sb.from("portal_records").update({ data: d, updated_by: me.email, updated_at: new Date().toISOString() }).eq("id", x.id).select("*");
        if (r.error || !r.data || !r.data.length){ alert("반영하지 못했습니다: " + errMsg(r)); return; } Object.assign(x, r.data[0]); u++;
      } else {
        var d2 = { quarter: q, name: a.name, dept: a.dept, email: a.email, rank: "팀원", late: a.late, short_h: a.short_h, missing: a.missing, status: "대상 확인", auto: auto };
        var r2 = await sb.from("portal_records").insert({ cat: "att", menu: "violations", data: d2, updated_by: me.email }).select("*");
        if (r2.error || !r2.data || !r2.data.length){ alert("반영하지 못했습니다: " + errMsg(r2)); return; } recs.push(r2.data[0]); n++;
      }
    }
    logp(key, "sync", q + " 신규 " + n + " · 갱신 " + u); toast(qLabel(q) + " 집계 반영: 신규 " + n + "명 · 갱신 " + u + "명");
  }
  var tFilter = { q: "", status: "", inc: "" };
  function vTargets(c){
    var host = $("#vb"), key = "att.violations", rows = S.recs[key] || [], w = can(key, "write"), e = can(key, "edit"), today = todayStr();
    function canEditRow(x){ return e || (w && String(x.created_by || "").toLowerCase() === me.email); }
    var qs = allQuarters(); if (qs.indexOf(violQ) < 0) violQ = qs[0];
    var per = aggregateQuarter(violQ, ""), savedM = qMonths(violQ).map(function(ym){ return ATT.months.filter(function(m){ return m.year === ym[0] && m.month === ym[1]; }).length; });
    var list = rows.filter(function(x){ var d = x.data; return d.quarter === violQ && (!tFilter.status || d.status === tFilter.status) && (!tFilter.inc || (tFilter.inc === "in" ? !d.exclude : !!d.exclude)) ; })
      .sort(function(a, b){ return appliedStep(b.data) - appliedStep(a.data) || String(a.data.name).localeCompare(String(b.data.name)); });
    var inc = list.filter(function(x){ return !x.data.exclude; }), cnt = [0, 0, 0, 0, 0, 0, 0]; inc.forEach(function(x){ cnt[appliedStep(x.data)]++; });
    var notSynced = Object.keys(per).filter(function(n){ var a = per[n]; if (!(a.late > 0 || a.short_h > 0)) return false; var x = rows.filter(function(y){ return y.data.quarter === violQ && y.data.name === n; })[0]; return !x || !x.data.auto || x.data.late !== a.late || x.data.short_h !== a.short_h; }).length;
    var h = '<div class="rec-tools"><select id="tq">' + qs.map(function(q){ return '<option value="' + q + '"' + (q === violQ ? " selected" : "") + '>' + qLabel(q) + '</option>'; }).join("") + '</select>' +
      '<span class="hint" style="font-size:12px">저장된 월 결과: ' + qMonths(violQ).map(function(ym, i){ return ym[1] + "월 " + (savedM[i] ? "✓" : "–"); }).join(" · ") + '</span><span class="grow"></span>' +
      (w ? '<button class="btn sm primary" id="tSync"' + (Object.keys(per).length ? "" : " disabled") + '>월 결과로 분기 집계 반영' + (notSynced ? ' (' + notSynced + ')' : '') + '</button>' : '') + '</div>' +
      '<div class="hint" style="font-size:12.5px;margin-bottom:10px">자동 필터링에서 저장한 3개월 결과를 사람별로 합산해 지각 횟수·미달 시간을 채우고, 운영 기준에 따라 지각 단계·미달 단계를 따로 계산합니다(같은 해 이전 분기에도 지각이 있으면 지각 안내 → 계획서 제출로 상향, 표에 「상향」 표시). 적용 단계는 둘 중 높은 단계이며, 사람을 누르면 단계를 직접 바꿀 수 있습니다. 조치하지 않을 사람은 「포함」 체크를 풀고 사유를 남기세요. 수기 추가·엑셀 붙여넣기도 됩니다.</div>' +
      '<div class="mini-stats"><div class="ms">조치 대상(포함)<b>' + inc.length + '</b></div>' + [1, 2, 3, 4].map(function(i){ return '<div class="ms">' + STEP[i] + '<b>' + cnt[i] + '</b></div>'; }).join("") + '<div class="ms">제외<b>' + (list.length - inc.length) + '</b></div><div class="ms">정정 완료<b>' + list.filter(function(x){ return x.data.status === "정정 완료(제외)"; }).length + '</b></div></div>' +
      '<div class="rec-tools"><select id="tInc"><option value="">포함·제외 전체</option><option value="in"' + (tFilter.inc === "in" ? " selected" : "") + '>조치 포함만</option><option value="out"' + (tFilter.inc === "out" ? " selected" : "") + '>제외만</option></select>' +
      '<select id="tS"><option value="">전체 상태</option>' + REC_DEF.violations.fields.filter(function(f){ return f[0] === "status"; })[0][3].map(function(s){ return '<option' + (s === tFilter.status ? " selected" : "") + '>' + s + '</option>'; }).join("") + '</select>' +
      '<input type="search" id="tT" placeholder="성명·소속 검색" value="' + esc(tFilter.q) + '"><span class="grow"></span><button class="btn sm" id="tCsv">CSV 내려받기</button>' +
      (w ? '<button class="btn sm" id="tPaste">엑셀 붙여넣기</button><button class="btn sm" id="tAdd">+ 수기 추가</button>' : '') + '</div>' +
      '<div class="tbl-box"><table class="rec compact"><thead><tr><th>포함</th><th>성명</th><th>소속</th><th>구분</th>' + qMonths(violQ).map(function(ym){ return '<th>' + ym[1] + '월 지각</th>'; }).join("") + '<th>지각 계</th><th>미달 계</th><th>지각 단계</th><th>미달 단계</th><th>적용 단계</th><th>조치 주체</th><th>진행 상태</th><th>소명 기한</th><th>출처</th></tr></thead><tbody>' +
      (list.length ? list.map(function(x){
        var d = x.data, ls = lateStepOf(d), ss = shortStepOf(d), s = appliedStep(d), months = (d.auto && d.auto.months) || {}, tag = function(t, ti){ return ' <span class="hint" style="font-size:11px"' + (ti ? ' title="' + ti + '"' : '') + '>' + t + '</span>'; };
        var prev = rows.filter(function(y){ return y.data.name === d.name && y.data.quarter === prevQuarter(d.quarter); })[0];
        var overdue = d.due && d.due < today && ["대상 확인", "안내 발송", "소명·정정 중"].indexOf(d.status) >= 0;
        return '<tr class="clk' + (d.exclude ? " ended" : "") + '" data-rid="' + x.id + '" data-s="' + esc([d.name, d.dept, d.note, d.doc, d.email].join(" ")) + '"><td><input type="checkbox" data-inc="' + x.id + '"' + (d.exclude ? "" : " checked") + (canEditRow(x) ? "" : " disabled") + ' title="' + esc(d.exclude_reason || "") + '"></td><td><b>' + esc(d.name) + '</b></td><td>' + esc(d.dept || "") + '</td><td>' + esc(d.rank || "") + '</td>' +
          qMonths(violQ).map(function(ym){ var mm = months[ym[1]]; return '<td class="n">' + (mm ? mm.late : "") + '</td>'; }).join("") +
          '<td class="n"><b>' + esc(d.late == null ? "" : d.late) + '</b></td><td class="n">' + (d.short_h ? hm(d.short_h) : "") + '</td><td>' + (ls ? stepBadge(ls) : '') + (lateUp(d) ? tag("상향", "같은 해 이전 분기에도 지각 → 안내에서 계획서 제출로 상향") : '') + (setN(d.late_step) ? tag("수기") : '') + '</td><td>' + (ss ? stepBadge(ss) : '') + (setN(d.short_step) ? tag("수기") : '') + '</td><td>' + stepBadge(s) + (setN(d.step) ? tag("수기") : '') + (prev ? '<div class="hint" style="font-size:11px">직전: ' + STEP[appliedStep(prev.data)] + '</div>' : '') + '</td>' +
          '<td style="font-size:12px">' + esc(actor(d, s)) + '</td><td>' + esc(d.status || "") + '</td><td' + (overdue ? ' style="color:var(--danger-700);font-weight:700"' : '') + '>' + esc(d.due || "") + '</td><td>' + (d.auto ? '<span class="badge info">자동</span>' : '<span class="badge neutral">수기</span>') + '</td></tr>';
      }).join("") : '<tr><td colspan="17" class="hint" style="padding:18px">이 분기 조치 대상이 없습니다. 자동 필터링에서 월 결과를 저장한 뒤 「월 결과로 분기 집계 반영」을 누르세요.</td></tr>') + '</tbody></table></div>';
    host.innerHTML = h;
    function rer(){ vTargets(c); }
    $("#tq").onchange = function(ev){ violQ = ev.target.value; rer(); };
    $("#tInc").onchange = function(ev){ tFilter.inc = ev.target.value; rer(); };
    $("#tS").onchange = function(ev){ tFilter.status = ev.target.value; rer(); };
    // 검색은 표를 다시 그리지 않고 행만 숨기거나 보여서 입력창 포커스를 유지합니다 (한글 입력 유지)
    function applyQ(){ var q = tFilter.q.trim(); $all("#vb tr[data-s]").forEach(function(tr){ tr.style.display = !q || tr.dataset.s.indexOf(q) >= 0 ? "" : "none"; }); }
    applyQ();
    $("#tT").addEventListener("input", function(ev){ tFilter.q = ev.target.value; applyQ(); });
    if ($("#tSync")) $("#tSync").onclick = async function(){ this.disabled = true; await syncQuarter(c, violQ, ""); rer(); };
    if ($("#tAdd")) $("#tAdd").onclick = function(){ openRecord(c, "violations", null, rer); };
    if ($("#tPaste")) $("#tPaste").onclick = function(){ pasteRecords(c, rer); };
    $("#tCsv").onclick = function(){ downloadCsv("근태 조치 대상_" + violQ, [["포함", function(x){ return x.data.exclude ? "제외" : "포함"; }], ["제외 사유", function(x){ return x.data.exclude_reason; }], ["분기", function(x){ return x.data.quarter; }], ["성명", function(x){ return x.data.name; }], ["소속", function(x){ return x.data.dept; }], ["구분", function(x){ return x.data.rank; }], ["이메일", function(x){ return x.data.email; }], ["지각", function(x){ return x.data.late; }], ["미달(h)", function(x){ return x.data.short_h; }], ["누락", function(x){ return x.data.missing; }], ["지각 단계", function(x){ return STEP[lateStepOf(x.data)]; }], ["지각 상향", function(x){ return lateUp(x.data) ? "상향" : ""; }], ["미달 단계", function(x){ return STEP[shortStepOf(x.data)]; }], ["기준 단계", function(x){ return STEP[baseStep(x.data)]; }], ["적용 단계", function(x){ return STEP[appliedStep(x.data)]; }], ["진행 상태", function(x){ return x.data.status; }], ["소명 기한", function(x){ return x.data.due; }], ["계획서·문서", function(x){ return x.data.doc; }], ["비고", function(x){ return x.data.note; }]], list); };
    $all("[data-inc]", host).forEach(function(cb){
      cb.onclick = function(ev){ ev.stopPropagation(); };
      cb.onchange = async function(){
        var x = rows.filter(function(y){ return y.id === cb.dataset.inc; })[0], d = Object.assign({}, x.data);
        if (!cb.checked){ var why = window.prompt(d.name + " 님을 조치 대상에서 제외하는 사유", d.exclude_reason || ""); if (why == null){ cb.checked = true; return; } d.exclude = true; d.exclude_reason = why; }
        else { delete d.exclude; }
        var r = await sb.from("portal_records").update({ data: d, updated_by: me.email, updated_at: new Date().toISOString() }).eq("id", x.id).select("*");
        if (r.error || !r.data || !r.data.length){ alert("저장하지 못했습니다: " + errMsg(r)); rer(); return; }
        Object.assign(x, r.data[0]); rer();
      };
    });
    $all("tr[data-rid]", host).forEach(function(tr){ tr.onclick = function(){ var x = rows.filter(function(y){ return y.id === tr.dataset.rid; })[0]; if (canEditRow(x)) openRecord(c, "violations", x, rer); }; });
  }
  /* ---------- v48: 누적 대상자 (조치 대상 목록에 한 번이라도 있었던 사람 전체, 읽기 전용) ---------- */
  var CU = { y: "", q: "", sort: "recent", sel: {} };
  function cuQL(q){ return q.slice(2, 4) + "." + q.slice(5, 6) + "Q"; }
  function cuPeople(yr){
    var g = {};
    (S.recs["att.violations"] || []).forEach(function(x){ var d = x.data || {}; if (!d.name || !/^\d{4}-[1-4]Q$/.test(d.quarter || "")) return; if (yr && d.quarter.slice(0, 4) !== String(yr)) return;
      var p = g[d.name] || (g[d.name] = { name: d.name, dept: "", rank: "", email: "", recs: [] }); p.recs.push(x); });
    return Object.keys(g).map(function(k){ var p = g[k]; p.recs.sort(function(a, b){ return a.data.quarter < b.data.quarter ? -1 : a.data.quarter > b.data.quarter ? 1 : 0; });
      var last = p.recs[p.recs.length - 1].data; p.dept = last.dept || ""; p.rank = last.rank || ""; p.email = last.email || "";
      p.qs = p.recs.map(function(x){ return x.data.quarter; }); p.first = p.qs[0]; p.last = p.qs[p.qs.length - 1];
      var inc = p.recs.filter(function(x){ return !x.data.exclude; });
      p.nq = inc.length; p.nAll = p.recs.length;
      p.late = inc.reduce(function(a, x){ return a + (+x.data.late || 0); }, 0);
      p.short_h = r2(inc.reduce(function(a, x){ return a + (+x.data.short_h || 0); }, 0));
      p.missing = inc.reduce(function(a, x){ return a + (+x.data.missing || 0); }, 0);
      p.maxStep = inc.reduce(function(a, x){ return Math.max(a, appliedStep(x.data)); }, 0);
      p.lastStep = appliedStep(last);
      var ys = {}; p.recs.forEach(function(x){ var y = x.data.quarter.slice(0, 4), o = ys[y] || (ys[y] = { y: y, nq: 0, late: 0, short_h: 0, missing: 0, maxStep: 0 }); if (x.data.exclude) return; o.nq++; o.late += +x.data.late || 0; o.short_h = r2(o.short_h + (+x.data.short_h || 0)); o.missing += +x.data.missing || 0; o.maxStep = Math.max(o.maxStep, appliedStep(x.data)); });
      p.years = Object.keys(ys).sort().map(function(y){ return ys[y]; });
      return p; });
  }
  function cuRow(x){ var d = x.data, ml = mailOf(d.quarter, d.name);
    return { q: d.quarter, late: +d.late || 0, short_h: +d.short_h || 0, missing: +d.missing || 0, base: baseStep(d), ls: lateStepOf(d), ss: shortStepOf(d), up: lateUp(d), step: appliedStep(d), status: d.status || "", ex: !!d.exclude, exr: d.exclude_reason || "", mail: ml ? ml.status + (ml.sent_at ? " " + String(ml.sent_at).slice(0, 10) : "") : "", note: d.note || "", months: (d.auto && d.auto.months) || {} }; }
  function cuXlsx(people, fname){
    var wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["성명", "소속", "구분", "대상 분기 수(포함)", "최초 분기", "최근 분기", "지각 누적(회)", "미달 누적", "누락 누적(회)", "최고 적용 단계", "최근 적용 단계", "대상 분기"]].concat(people.map(function(p){ return [p.name, p.dept, p.rank, p.nq, qLabel(p.first), qLabel(p.last), p.late, hm(p.short_h), p.missing, STEP[p.maxStep], STEP[p.lastStep], p.qs.map(cuQL).join(", ")]; }))), "누적 요약");
    var yr = [["성명", "소속", "연도", "대상 분기 수", "지각(회)", "미달", "누락(회)", "최고 적용 단계"]]; people.forEach(function(p){ p.years.forEach(function(o){ yr.push([p.name, p.dept, o.y, o.nq, o.late, hm(o.short_h), o.missing, STEP[o.maxStep]]); }); });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(yr), "연도별");
    var qr = [["성명", "소속", "분기", "지각(회)", "미달", "누락(회)", "지각 단계", "미달 단계", "기준 단계", "적용 단계", "진행 상태", "포함 여부", "제외 사유", "메일", "비고"]];
    people.forEach(function(p){ p.recs.forEach(function(x){ var r = cuRow(x); qr.push([p.name, p.dept, qLabel(r.q), r.late, hm(r.short_h), r.missing, STEP[r.ls] + (r.up ? "(상향)" : ""), STEP[r.ss], STEP[r.base], STEP[r.step], r.status, r.ex ? "제외" : "포함", r.exr, r.mail, r.note]); }); });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(qr), "분기별 상세");
    XLSX.writeFile(wb, fname.replace(/[\\\/:*?"<>|]/g, "") + ".xlsx"); logp("att.violations", "export", "누적 대상자 " + people.length + "명");
  }
  function cuPerson(name){
    var p = cuPeople("").filter(function(z){ return z.name === name; })[0]; if (!p) return; var tab = "q";
    var m = showModal("", "wide");
    function draw(){
      var body;
      if (tab === "q") body = '<table class="rec compact res-t"><thead><tr><th>분기</th><th>월별 지각</th><th>지각 계</th><th>미달 계</th><th>누락</th><th>기준 단계</th><th>적용 단계</th><th>진행 상태</th><th>메일</th><th>비고</th></tr></thead><tbody>' +
        p.recs.map(function(x){ var r = cuRow(x); return '<tr' + (r.ex ? ' class="ended" title="제외: ' + esc(r.exr) + '"' : '') + '><td><b>' + qLabel(r.q) + '</b>' + (r.ex ? ' <span class="badge neutral">제외</span>' : '') + '</td><td style="font-size:12px">' + qMonths(r.q).map(function(ym){ var mm = r.months[ym[1]]; return ym[1] + "월 " + (mm ? mm.late || 0 : "-"); }).join(" · ") + '</td><td>' + r.late + '</td><td>' + (r.short_h ? hm(r.short_h) : "") + '</td><td>' + (r.missing || "") + '</td><td>' + stepBadge(r.base) + '</td><td>' + stepBadge(r.step) + '</td><td>' + esc(r.status) + '</td><td style="font-size:12px">' + esc(r.mail) + '</td><td style="font-size:12px;text-align:left">' + esc(r.note) + '</td></tr>'; }).join("") + '</tbody></table>';
      else if (tab === "y") body = '<table class="rec compact res-t"><thead><tr><th>연도</th><th>대상 분기 수</th><th>지각(회)</th><th>미달</th><th>누락(회)</th><th>최고 적용 단계</th></tr></thead><tbody>' +
        p.years.map(function(o){ return '<tr><td><b>' + o.y + '년</b></td><td>' + o.nq + '</td><td>' + o.late + '</td><td>' + (o.short_h ? hm(o.short_h) : "") + '</td><td>' + (o.missing || "") + '</td><td>' + stepBadge(o.maxStep) + '</td></tr>'; }).join("") + '</tbody></table>';
      else body = '<div class="mini-stats"><div class="ms">대상 분기(포함)<b>' + p.nq + '</b></div><div class="ms">지각 누적<b>' + p.late + '회</b></div><div class="ms">미달 누적<b>' + hm(p.short_h) + '</b></div><div class="ms">누락 누적<b>' + p.missing + '회</b></div><div class="ms">최고 단계<b>' + STEP[p.maxStep] + '</b></div></div><p class="hint">최초 ' + qLabel(p.first) + ' · 최근 ' + qLabel(p.last) + (p.nAll > p.nq ? ' · 제외 처리된 분기 ' + (p.nAll - p.nq) + '개는 합계에서 뺐습니다.' : '') + '</p>';
      m.innerHTML = '<div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start"><div><h3 style="margin:0">' + esc(p.name) + ' <span class="hint" style="font-size:13px;font-weight:400">' + esc(p.dept) + ' · ' + esc(p.rank) + '</span></h3><div class="hint" style="font-size:12.5px">조치 대상 목록 기록 기준 누적 이력 (수정은 「조치 대상 목록」에서)</div></div><div style="display:flex;gap:6px"><button class="btn sm" id="cuX1">엑셀 내려받기</button><button class="btn sm ghost" id="cuC">닫기 ✕</button></div></div>' +
        '<div class="gtabs" style="margin-top:12px">' + [["q", "분기별"], ["y", "연도별"], ["a", "전체"]].map(function(t){ return '<button class="' + (tab === t[0] ? "on" : "") + '" data-ct="' + t[0] + '">' + t[1] + '</button>'; }).join("") + '</div><div class="tbl-box" style="max-height:none">' + body + '</div>';
      $("#cuC", m).onclick = closeModal; $("#cuX1", m).onclick = function(){ cuXlsx([p], "근태 누적 이력_" + p.name); };
      $all("[data-ct]", m).forEach(function(b){ b.onclick = function(){ tab = b.dataset.ct; draw(); }; });
    }
    draw();
  }
  function vCumul(c){
    var host = $("#vb"), all = cuPeople(""), ys = {}; all.forEach(function(p){ p.qs.forEach(function(q){ ys[q.slice(0, 4)] = 1; }); });
    var yl = Object.keys(ys).sort().reverse(); if (CU.y && !ys[CU.y]) CU.y = "";
    var people = CU.y ? cuPeople(CU.y) : all;
    var h = '<div class="rec-tools"><label class="hint" style="font-size:12.5px;display:flex;gap:6px;align-items:center">연도<select id="cuY"><option value="">전체 기간</option>' + yl.map(function(y){ return '<option' + (y === CU.y ? " selected" : "") + '>' + y + '</option>'; }).join("") + '</select></label>' +
      '<input type="search" id="cuQ" placeholder="성명·소속 검색" value="' + esc(CU.q) + '"><label class="hint" style="font-size:12.5px;display:flex;gap:6px;align-items:center">정렬<select id="cuS">' + [["recent", "최근 대상 순"], ["nq", "대상 횟수 많은순"], ["late", "지각 누적 많은순"], ["short", "미달 누적 많은순"], ["step", "최고 단계 높은순"], ["name", "이름순"]].map(function(o){ return '<option value="' + o[0] + '"' + (o[0] === CU.sort ? " selected" : "") + '>' + o[1] + '</option>'; }).join("") + '</select></label>' +
      '<span class="grow"></span><span class="hint" id="cuN" style="font-size:12px"></span><button class="btn sm" id="cuXs">선택 엑셀</button><button class="btn sm" id="cuXa">보이는 전체 엑셀</button></div>' +
      '<div class="hint" style="font-size:12.5px;margin-bottom:10px">조치 대상 목록에 한 번이라도 올랐던 사람을 모두 모아 둔 표입니다(기록이 있는 처음부터). 합계는 「포함」인 분기만 더하고, 제외된 분기도 이력에는 보입니다. 이름을 누르면 분기별·연도별·전체 이력을 보고 엑셀로 받을 수 있습니다. 수정은 「조치 대상 목록」에서 합니다.</div>' +
      '<div class="mini-stats"><div class="ms">누적 인원<b>' + people.length + '</b></div><div class="ms">2개 분기 이상<b>' + people.filter(function(p){ return p.nq >= 2; }).length + '</b></div><div class="ms">면담 이상 경험<b>' + people.filter(function(p){ return p.maxStep >= 3; }).length + '</b></div></div>' +
      '<div class="tbl-box"><table class="rec compact" id="cuT"></table></div>';
    host.innerHTML = h;
    function draw(){
      var q = CU.q.trim(), l = people.filter(function(p){ return !q || (p.name + " " + p.dept).indexOf(q) >= 0; });
      var k = CU.sort; l.sort(function(a, b){ return k === "name" ? a.name.localeCompare(b.name) : (k === "recent" ? (a.last < b.last ? 1 : a.last > b.last ? -1 : 0) : k === "nq" ? b.nq - a.nq : k === "late" ? b.late - a.late : k === "short" ? b.short_h - a.short_h : b.maxStep - a.maxStep) || a.name.localeCompare(b.name); });
      var allOn = l.length && l.every(function(p){ return CU.sel[p.name]; });
      $("#cuT").innerHTML = '<thead><tr><th><input type="checkbox" id="cuAll"' + (allOn ? " checked" : "") + '></th><th>성명</th><th>소속</th><th>구분</th><th>대상 분기 수</th><th>지각 누적</th><th>미달 누적</th><th>누락 누적</th><th>최고 단계</th><th>최근 단계</th><th>분기별 이력</th></tr></thead><tbody>' +
        (l.length ? l.map(function(p){ return '<tr class="clk" data-cup="' + esc(p.name) + '"><td><input type="checkbox" data-cus="' + esc(p.name) + '"' + (CU.sel[p.name] ? " checked" : "") + '></td><td><b>' + esc(p.name) + '</b></td><td>' + esc(p.dept) + '</td><td>' + esc(p.rank) + '</td><td class="n">' + p.nq + (p.nAll > p.nq ? ' <span class="hint" style="font-size:11px">(+제외 ' + (p.nAll - p.nq) + ')</span>' : '') + '</td><td class="n">' + (p.late || "") + '</td><td class="n">' + (p.short_h ? hm(p.short_h) : "") + '</td><td class="n">' + (p.missing || "") + '</td><td>' + stepBadge(p.maxStep) + '</td><td>' + stepBadge(p.lastStep) + '</td><td style="font-size:12px;text-align:left">' +
          p.recs.map(function(x){ return '<span style="white-space:nowrap;' + (x.data.exclude ? "opacity:.5;text-decoration:line-through" : "") + '">' + cuQL(x.data.quarter) + ' ' + STEP[appliedStep(x.data)] + '</span>'; }).join(" · ") + '</td></tr>'; }).join("")
          : '<tr><td colspan="11" class="hint" style="padding:18px">해당하는 사람이 없습니다. 조치 대상 목록에 기록이 생기면 여기에 쌓입니다.</td></tr>') + '</tbody>';
      var n = Object.keys(CU.sel).filter(function(z){ return CU.sel[z]; }).length; $("#cuN").textContent = n ? n + "명 선택" : "";
      $("#cuAll").onchange = function(e){ l.forEach(function(p){ CU.sel[p.name] = e.target.checked; }); draw(); };
      $all("[data-cus]", host).forEach(function(cb){ cb.onclick = function(e){ e.stopPropagation(); }; cb.onchange = function(){ CU.sel[cb.dataset.cus] = cb.checked; var n2 = Object.keys(CU.sel).filter(function(z){ return CU.sel[z]; }).length; $("#cuN").textContent = n2 ? n2 + "명 선택" : ""; }; });
      $all("tr[data-cup]", host).forEach(function(tr){ tr.onclick = function(){ cuPerson(tr.dataset.cup); }; });
      $("#cuXa").onclick = function(){ if (!l.length){ alert("내려받을 사람이 없습니다."); return; } cuXlsx(l, "근태 누적 대상자_" + (CU.y || "전체 기간")); };
    }
    $("#cuY").onchange = function(e){ CU.y = e.target.value; vCumul(c); };
    $("#cuS").onchange = function(e){ CU.sort = e.target.value; draw(); };
    $("#cuQ").addEventListener("input", function(e){ CU.q = e.target.value; draw(); });
    $("#cuXs").onclick = function(){ var l = people.filter(function(p){ return CU.sel[p.name]; }); if (!l.length){ alert("내려받을 사람을 먼저 체크하세요."); return; } cuXlsx(l, "근태 누적 대상자_선택 " + l.length + "명"); };
    draw();
  }
  function pasteRecords(c, after){
    var key = "att.violations";
    var m = showModal('<h3>엑셀에서 붙여넣기</h3><p class="hint">엑셀에서 아래 순서의 열을 복사해 붙여넣으세요(머리글 행은 있어도 됩니다).<br><b>성명 · 소속 · 구분(팀원/팀장/실장 이상) · 지각(회) · 미달(시간)</b></p>' +
      '<label class="hint" style="font-size:12.5px">분기<input id="pQ" value="' + esc(violQ || curQuarter()) + '"></label>' +
      '<textarea id="pT" rows="10" placeholder="홍길동&#9;개발팀&#9;팀원&#9;3&#9;2.5"></textarea><div id="pPrev" class="hint" style="font-size:12.5px"></div>' +
      '<div class="modal-actions"><button class="btn ghost" id="pNo">취소</button><button class="btn primary" id="pOk">추가</button></div>', "wide");
    function parse(){
      return $("#pT", m).value.split(/\r?\n/).map(function(l){ return l.split("\t"); }).filter(function(c2){ return c2[0] && c2[0].trim() && !/성명|이름/.test(c2[0]); }).map(function(c2){
        function num(v){ v = String(v || "").replace(/[^\d.]/g, ""); return v === "" ? undefined : +v; }
        return { name: c2[0].trim(), dept: (c2[1] || "").trim(), rank: (c2[2] || "팀원").trim() || "팀원", late: num(c2[3]), short_h: num(c2[4]) };
      });
    }
    $("#pT", m).addEventListener("input", function(){ var p = parse(); $("#pPrev", m).textContent = p.length + "명 인식됨"; });
    $("#pNo", m).onclick = closeModal;
    $("#pOk", m).onclick = async function(){
      var q = $("#pQ", m).value.trim(); if (!/^\d{4}-[1-4]Q$/.test(q)){ alert("분기는 2026-3Q 형식으로 입력하세요."); return; }
      var p = parse(); if (!p.length){ alert("붙여넣은 내용이 없습니다."); return; }
      var ins = p.map(function(d){ d.quarter = q; d.status = "대상 확인"; Object.keys(d).forEach(function(k){ if (d[k] === undefined) delete d[k]; }); return { cat: "att", menu: "violations", data: d, updated_by: me.email }; });
      var r = await sb.from("portal_records").insert(ins).select("*");
      if (r.error){ alert("추가하지 못했습니다: " + r.error.message); return; }
      S.recs[key] = S.recs[key].concat(r.data || []); violQ = q; logp(key, "paste", p.length + "명"); closeModal(); toast(p.length + "명을 추가했습니다."); after();
    };
  }

  /* ---------- 메일 발송 (1단계: 초안 자동 생성 + 발송·회신 기록) ---------- */
  var DEF_SUBJECT = "[HRM팀] {분기} 근태 현황 확인 및 정정 요청 안내";
  var DEF_TPL = "안녕하세요, {이름}님. HRM팀입니다.\n\n회사는 선택적 근로시간제를 운영하고 있으며, 구성원 여러분의 자유와 책임을 기반으로 근태를 관리하고 있습니다.\n\n최근 근태 현황을 점검한 결과, 아래와 같이 근태 미준수 내역이 확인되어 안내드립니다.\n\n<근태 현황>\n\n■ 지각\n{월별지각}\n- {분기} 누적 지각: {분기지각}회\n\n■ 의무 근로시간 미달\n{월별미달}\n- {분기} 누적 미달 시간: {분기미달}\n\n출퇴근 기록의 누락 또는 기타 불가피한 사유로 발생하였을 가능성을 고려하여 사실 확인 및 정정 기간을 부여하고자 합니다.\n\n근태 미준수 사유가 출퇴근 기록 누락인 경우에는 {정정기한}까지 \"근무 결과 신청\" 문서를 상신하여 정정해 주시기 바랍니다.\n\n기한 내 근태 정정이 이루어지는 경우, 해당 건은 근태 미준수에서 제외됩니다.\n\n정정이 이루어지지 않는 경우, 근태 미준수 대응 프로세스에 따라 단계별 조치가 진행될 수 있습니다.\n\n근태관리와 관련하여 개인적·업무적 사유가 있거나 회사 차원의 지원이 필요한 사항이 있다면 함께 검토할 수 있도록 공유 바랍니다.\n\n감사합니다.\n\nHRM팀 드림";
  var MT_TYPES = [["late", "지각만"], ["short", "미달만"], ["both", "지각+미달"]];
  var DEF_ACT = { late_1: "이번 분기 지각 내역을 안내드리며, 이후 출근 시간 준수를 부탁드립니다.", late_2: "지각이 반복되어 근태 개선 계획서 제출을 요청드립니다.", late_3: "지각이 지속되어 {면담자}와의 면담이 진행될 예정입니다.", late_4: "근태 미준수가 지속되어 경고 조치가 진행될 예정입니다.",
    short_1: "의무 근로시간 준수를 안내드리며, 근무 계획 시 참고 부탁드립니다.", short_2: "의무 근로시간 미달에 대해 근태 개선 계획서 제출을 요청드립니다.", short_3: "의무 근로시간 미달이 크게 발생하여 {면담자}와의 면담이 진행될 예정입니다.", short_4: "의무 근로시간 미달이 크게 발생하여 경고 조치가 진행될 예정입니다." };
  function jset(k){ var v = setting(k, null); if (!v) return {}; if (typeof v === "string"){ try { return JSON.parse(v) || {}; } catch (e){ return {}; } } return v; }
  function mtType(d){ var l = (+d.late || 0) > 0, h = (+d.short_h || 0) > 0; return l && h ? "both" : h ? "short" : "late"; }
  function mtStep(d){ return Math.min(4, Math.max(1, appliedStep(d))); }
  function mtSecOut(t, head){ return t.replace(new RegExp("■ " + head + "[^\\n]*\\n[\\s\\S]*?(\\n\\n|$)"), ""); }
  function mtSecAct(t, head, ph){ return t.replace(new RegExp("(■ " + head + "[^\\n]*\\n[\\s\\S]*?)(\\n\\n)"), "$1\n- 조치: " + ph + "$2"); }
  // 칸을 따로 만들지 않았으면 기존 공통 양식에서 유형에 맞게 ■지각 / ■의무 근로시간 미달 블록을 빼거나 조치 문구 줄을 붙여 씁니다
  function mtDefault(type){ var b = setting("mail_tpl", DEF_TPL);
    b = type === "short" ? mtSecOut(b, "지각") : mtSecAct(b, "지각", "{지각조치}");
    b = type === "late" ? mtSecOut(b, "의무 근로시간 미달") : mtSecAct(b, "의무 근로시간 미달", "{미달조치}");
    return { s: setting("mail_subject", DEF_SUBJECT), b: b }; }
  function mtGet(type, step, all){ var o = (all || jset("mail_tpls"))[type + "_" + step]; return o && (o.s || o.b) ? { s: o.s || "", b: o.b || "", custom: true } : Object.assign(mtDefault(type), { custom: false }); }
  function mtFor(d){ return mtGet(mtType(d), mtStep(d)); }
  function actGet(k, all){ var v = (all || jset("mail_acts"))[k]; return setN(v) ? v : DEF_ACT[k] || ""; }
  function interviewer(d){ return (d.rank || "팀원") === "팀원" ? "1차 상위 직책자" : "근태 담당자"; }
  function yearSum(d){ var y = String(d.quarter || "").slice(0, 4), o = { late: 0, short_h: 0 };
    (S.recs["att.violations"] || []).forEach(function(x){ var e = x.data; if (e.name !== d.name || e.exclude || String(e.quarter || "").slice(0, 4) !== y || String(e.quarter) > d.quarter) return; o.late += +e.late || 0; o.short_h = r2(o.short_h + (+e.short_h || 0)); }); return o; }
  function mailOf(q, name){ var l = ATT.mails.filter(function(m){ return m.quarter === q && m.name === name; }); return l[l.length - 1]; }
  function fillTpl(tpl, d, q, due){
    var ms = qMonths(q), mo = (d.auto && d.auto.months) || {};
    var qShort = q.slice(2, 4) + "년 " + q.slice(5, 6) + "분기";
    var ls = lateStepOf(d), ss = shortStepOf(d), ys = yearSum(d);
    tpl = tpl.replace(/\{지각조치\}/g, ls ? actGet("late_" + Math.min(4, ls)) : "").replace(/\{미달조치\}/g, ss ? actGet("short_" + Math.min(4, ss)) : "");
    tpl = tpl.replace(/\{지각단계\}/g, STEP[ls]).replace(/\{미달단계\}/g, STEP[ss]).replace(/\{적용단계\}/g, STEP[appliedStep(d)]).replace(/\{면담자\}/g, interviewer(d))
      .replace(/\{연간지각\}/g, String(ys.late)).replace(/\{연간미달\}/g, hm(ys.short_h));
    return tpl.replace(/\{이름\}/g, d.name || "").replace(/\{분기\}/g, qShort)
      .replace(/\{월별지각\}/g, ms.map(function(ym){ return "- " + ym[0] + "년 " + ym[1] + "월 : " + ((mo[ym[1]] && mo[ym[1]].late) || 0) + "회"; }).join("\n"))
      .replace(/\{분기지각\}/g, String(d.late || 0))
      .replace(/\{월별미달\}/g, ms.map(function(ym){ return "- " + ym[0] + "년 " + ym[1] + "월 : " + hm((mo[ym[1]] && mo[ym[1]].short_h) || 0); }).join("\n"))
      .replace(/\{분기미달\}/g, hm(d.short_h || 0))
      .replace(/\{정정기한\}/g, due ? md(due).replace(/^(\d+)\/(\d+)/, function(_, a, b){ return (+a) + "/" + (+b); }).replace(" (", "(") : "(정정 기한)");
  }
  function vMail(c){
    var host = $("#vb"), key = "att.violations", w = can(key, "write"), qs = allQuarters(); if (qs.indexOf(violQ) < 0) violQ = qs[0];
    var due = setting("due_" + violQ, ""), tpl = setting("mail_tpl", DEF_TPL), subj = setting("mail_subject", DEF_SUBJECT);
    var list = (S.recs[key] || []).filter(function(x){ return x.data.quarter === violQ && !x.data.exclude && appliedStep(x.data) >= 1; }).sort(function(a, b){ return String(a.data.name).localeCompare(String(b.data.name)); });
    var st = { none: 0, draft: 0, sent: 0, replied: 0 }; list.forEach(function(x){ var m = mailOf(violQ, x.data.name); st[!m ? "none" : m.status === "회신" ? "replied" : m.status === "발송" ? "sent" : "draft"]++; });
    var h = '<div class="rec-tools"><select id="mq">' + qs.map(function(q){ return '<option value="' + q + '"' + (q === violQ ? " selected" : "") + '>' + qLabel(q) + '</option>'; }).join("") + '</select>' +
      '<label class="hint" style="font-size:12.5px;display:flex;gap:6px;align-items:center">정정 기한<input type="date" id="mdue" value="' + esc(due) + '"' + (w ? "" : " disabled") + '></label><span class="grow"></span>' +
      (w ? '<button class="btn sm" id="mTpl">메일 양식 편집</button>' : '') + '<button class="btn sm" id="mTo">받는 사람 복사</button></div>' +
      '<div class="hint" style="font-size:12.5px;margin-bottom:10px">조치 대상 목록에서 「포함」인 사람에게 보낼 정정 요청 메일 본문을 자동으로 만듭니다. 양식은 사람마다 고치지 않고 「메일 양식 편집」에서 단계(안내·계획서 제출·면담·경고) × 유형(지각만·미달만·지각+미달)별로 한 번 만들어 두면, 각 사람의 적용 단계와 위반 유형에 맞는 양식이 자동으로 골라집니다. 「메일 열기」로 메일 프로그램에서 보내거나 「본문 복사」로 그룹웨어 메일에 붙여넣은 뒤, 보냈으면 「발송 완료」를 눌러 기록하세요. (자동 발송은 다음 단계에서 연결 예정)</div>' +
      '<div class="mini-stats"><div class="ms">메일 대상<b>' + list.length + '</b></div><div class="ms">미작성<b>' + st.none + '</b></div><div class="ms">초안<b>' + st.draft + '</b></div><div class="ms">발송<b>' + st.sent + '</b></div><div class="ms">회신<b>' + st.replied + '</b></div></div>' +
      '<div class="tbl-box"><table class="rec compact"><thead><tr><th>성명</th><th>소속</th><th>이메일</th><th>지각</th><th>미달</th><th>적용 단계</th><th>적용 양식</th><th>메일 상태</th><th></th></tr></thead><tbody>' +
      (list.length ? list.map(function(x){
        var d = x.data, ml = mailOf(violQ, d.name), s = !ml ? "미작성" : ml.status;
        return '<tr><td><b>' + esc(d.name) + '</b></td><td>' + esc(d.dept || "") + '</td><td>' + (w ? '<input class="em" data-em="' + x.id + '" value="' + esc(d.email || "") + '" placeholder="이메일 입력">' : esc(d.email || "")) + '</td>' +
          '<td class="n">' + esc(d.late || 0) + '회</td><td class="n">' + hm(d.short_h || 0) + '</td><td>' + stepBadge(appliedStep(d)) + '</td><td style="font-size:12px;white-space:nowrap">' + esc(MT_TYPES.filter(function(t){ return t[0] === mtType(d); })[0][1] + " · " + STEP[mtStep(d)]) + (mtFor(d).custom ? "" : ' <span class="hint" style="font-size:11px">(기본)</span>') + '</td>' +
          '<td><span class="badge ' + (s === "회신" ? "good" : s === "발송" ? "info" : s === "초안" ? "warn" : "neutral") + '">' + s + '</span>' + (ml && ml.sent_at ? '<div class="hint" style="font-size:11px">' + esc(String(ml.sent_at).slice(0, 10)) + '</div>' : '') + '</td>' +
          '<td style="white-space:nowrap"><button class="btn sm" data-mv="' + x.id + '">초안 보기</button></td></tr>';
      }).join("") : '<tr><td colspan="9" class="hint" style="padding:18px">이 분기 메일 대상이 없습니다. 조치 대상 목록에서 대상을 확정하세요.</td></tr>') + '</tbody></table></div>';
    host.innerHTML = h;
    function rer(){ vMail(c); }
    $("#mq").onchange = function(e){ violQ = e.target.value; rer(); };
    $("#mdue").onchange = function(e){ saveSetting("due_" + violQ, e.target.value).then(rer); };
    $("#mTo").onclick = function(){ var t = list.map(function(x){ return x.data.email; }).filter(Boolean).join("; "); if (!t){ alert("이메일이 입력된 대상이 없습니다."); return; } navigator.clipboard.writeText(t).then(function(){ toast("받는 사람 " + t.split("; ").length + "명을 복사했습니다."); }); };
    if ($("#mTpl")) $("#mTpl").onclick = function(){ mtEditor(rer); };
    $all("input[data-em]", host).forEach(function(i){ i.onchange = async function(){ var x = list.filter(function(y){ return y.id === i.dataset.em; })[0], d = Object.assign({}, x.data, { email: i.value.trim() });
      var r = await sb.from("portal_records").update({ data: d, updated_by: me.email, updated_at: new Date().toISOString() }).eq("id", x.id).select("*"); if (r.error || !r.data || !r.data.length){ alert("저장하지 못했습니다: " + errMsg(r)); return; } Object.assign(x, r.data[0]); toast("이메일을 저장했습니다."); }; });
    $all("[data-mv]", host).forEach(function(b){ b.onclick = function(){ mailModal(c, list.filter(function(y){ return y.id === b.dataset.mv; })[0], rer); }; });
  }
  // v49: 단계 × 유형별 메일 양식 편집 (빈 칸 = 기존 공통 양식에서 자동으로 만든 기본 양식)
  function mtEditor(after){
    var ed = JSON.parse(JSON.stringify(jset("mail_tpls"))), acts = JSON.parse(JSON.stringify(jset("mail_acts"))), cur = { t: "both", s: 1 };
    var PH = "{이름} {분기} {월별지각} {분기지각} {월별미달} {분기미달} {정정기한} {지각단계} {미달단계} {적용단계} {지각조치} {미달조치} {면담자} {연간지각} {연간미달}";
    var m = showModal('<div style="display:flex;justify-content:space-between;gap:10px"><h3>메일 양식 편집 (단계 × 유형)</h3><button class="btn sm ghost" id="eX">닫기 ✕</button></div>' +
      '<p class="hint" style="font-size:12.5px">칸을 골라 제목·본문을 고치면 그 단계·유형에 해당하는 모든 사람에게 한꺼번에 적용됩니다. 손대지 않은 칸은 기존 공통 양식에서 자동으로 만든 기본 양식을 씁니다. 적용 단계가 견책 검토 이상이면 「경고」 칸을 씁니다.<br>치환 항목: ' + esc(PH) + '</p>' +
      '<div class="scrollx"><table class="dt" id="eGrid"></table></div>' +
      '<div id="eCur" class="hint" style="font-size:13px;font-weight:700;margin:10px 0 4px"></div>' +
      '<label class="hint" style="font-size:12.5px">제목</label><input id="eS"><label class="hint" style="font-size:12.5px">본문</label><textarea id="eB" rows="16" style="min-height:320px"></textarea>' +
      '<div class="rec-tools" style="margin-top:6px"><button class="btn sm ghost" id="eDef">이 칸을 기본 양식으로</button><button class="btn sm ghost" id="eCopyT">이 양식을 같은 유형 모든 단계에 복사</button><button class="btn sm ghost" id="eCopyA">이 양식을 모든 칸에 복사</button></div>' +
      '<details style="margin-top:12px"><summary style="cursor:pointer;font-weight:700;font-size:13px">단계별 조치 문구 — 본문의 {지각조치} · {미달조치} 자리에 들어갑니다</summary><div class="hint" style="font-size:12px;margin:6px 0">지각과 미달은 단계가 따로 매겨지므로, 지각+미달 메일에는 사람마다 각 항목의 단계에 맞는 문구가 들어갑니다. {면담자} {정정기한}도 쓸 수 있습니다.</div>' +
      '<table class="dt"><thead><tr><th>단계</th><th>지각</th><th>의무 근로시간 미달</th></tr></thead><tbody>' + [1, 2, 3, 4].map(function(n){ return '<tr><td style="white-space:nowrap">' + STEP[n] + '</td>' + ["late", "short"].map(function(k){ return '<td><textarea data-act="' + k + "_" + n + '" rows="2" style="min-width:260px">' + esc(actGet(k + "_" + n, acts)) + '</textarea></td>'; }).join("") + '</tr>'; }).join("") + '</tbody></table></details>' +
      '<div class="modal-actions"><button class="btn ghost" id="eN">취소</button><button class="btn primary" id="eO">저장</button></div>', "wide");
    function commit(){ var k = cur.t + "_" + cur.s, v = { s: $("#eS", m).value, b: $("#eB", m).value }, dft = mtDefault(cur.t);
      if (v.s === dft.s && v.b === dft.b) delete ed[k]; else ed[k] = v; }
    function load(){ var o = mtGet(cur.t, cur.s, ed); $("#eS", m).value = o.s; $("#eB", m).value = o.b;
      $("#eCur", m).textContent = "편집 중: " + MT_TYPES.filter(function(t){ return t[0] === cur.t; })[0][1] + " · " + STEP[cur.s] + (o.custom ? " (맞춤 양식)" : " (기본 양식)"); grid(); }
    function grid(){ $("#eGrid", m).innerHTML = '<thead><tr><th>유형 / 단계</th>' + [1, 2, 3, 4].map(function(n){ return '<th>' + STEP[n] + '</th>'; }).join("") + '</tr></thead><tbody>' +
      MT_TYPES.map(function(t){ return '<tr><td style="white-space:nowrap"><b>' + t[1] + '</b></td>' + [1, 2, 3, 4].map(function(n){ var on = cur.t === t[0] && cur.s === n, cu = !!(ed[t[0] + "_" + n] && (ed[t[0] + "_" + n].s || ed[t[0] + "_" + n].b));
        return '<td><button type="button" class="btn sm' + (on ? " primary" : cu ? "" : " ghost") + '" data-cell="' + t[0] + "|" + n + '">' + (cu ? "맞춤" : "기본") + '</button></td>'; }).join("") + '</tr>'; }).join("") + '</tbody>';
      $all("[data-cell]", m).forEach(function(b){ b.onclick = function(){ commit(); var p = b.dataset.cell.split("|"); cur = { t: p[0], s: +p[1] }; load(); }; }); }
    load();
    $("#eX", m).onclick = closeModal; $("#eN", m).onclick = closeModal;
    $("#eDef", m).onclick = function(){ delete ed[cur.t + "_" + cur.s]; load(); };
    $("#eCopyT", m).onclick = function(){ commit(); var v = { s: $("#eS", m).value, b: $("#eB", m).value }; [1, 2, 3, 4].forEach(function(n){ ed[cur.t + "_" + n] = { s: v.s, b: v.b }; }); load(); toast("같은 유형 4개 단계에 복사했습니다. 저장을 눌러야 반영됩니다."); };
    $("#eCopyA", m).onclick = function(){ if (!confirm("지금 양식을 12개 칸 모두에 복사할까요? 유형별로 ■지각·■미달 블록이 필요 없는 칸은 직접 지워 주세요.")) return; commit(); var v = { s: $("#eS", m).value, b: $("#eB", m).value }; MT_TYPES.forEach(function(t){ [1, 2, 3, 4].forEach(function(n){ ed[t[0] + "_" + n] = { s: v.s, b: v.b }; }); }); load(); };
    $("#eO", m).onclick = async function(){ commit(); $all("[data-act]", m).forEach(function(t){ var k = t.dataset.act; if (t.value.trim() === DEF_ACT[k] || !t.value.trim()) delete acts[k]; else acts[k] = t.value; });
      if (await saveSetting("mail_tpls", ed) && await saveSetting("mail_acts", acts)){ closeModal(); toast("메일 양식을 저장했습니다."); after(); } };
  }
  async function upsertMail(ml, patch){
    var r = ml ? await sb.from("portal_att_mails").update(Object.assign({ updated_at: new Date().toISOString() }, patch)).eq("id", ml.id).select("*")
               : await sb.from("portal_att_mails").insert(patch).select("*");
    if (r.error || !r.data || !r.data.length){ alert("메일 기록을 저장하지 못했습니다: " + errMsg(r)); return null; }
    if (ml) Object.assign(ml, r.data[0]); else ATT.mails.push(r.data[0]);
    return r.data[0];
  }
  function mailModal(c, x, after){
    var d = x.data, q = violQ, ml = mailOf(q, d.name), due = setting("due_" + q, ""), w = can("att.violations", "write");
    var mt = mtFor(d), mtLbl = MT_TYPES.filter(function(t){ return t[0] === mtType(d); })[0][1] + " · " + STEP[mtStep(d)];
    var subj = ml && ml.subject ? ml.subject : fillTpl(mt.s, d, q, due);
    var body = ml && ml.body ? ml.body : fillTpl(mt.b, d, q, due);
    var m = showModal('<div style="display:flex;justify-content:space-between;gap:10px"><h3>' + esc(d.name) + ' · 정정 요청 메일</h3><button class="btn sm ghost" id="mx">닫기 ✕</button></div>' +
      '<p class="hint">받는 사람: ' + esc(d.email || "이메일 없음 — 목록에서 입력하세요") + (ml ? ' · 상태: ' + esc(ml.status) + (ml.sent_at ? " (" + esc(String(ml.sent_at).slice(0, 10)) + ")" : "") : "") + ' · 적용 양식: ' + esc(mtLbl) + (mt.custom ? "" : " (기본)") + ' · 지각 ' + esc(STEP[lateStepOf(d)]) + (lateUp(d) ? "(상향)" : "") + ' / 미달 ' + esc(STEP[shortStepOf(d)]) + '</p>' +
      '<label class="hint" style="font-size:12.5px">제목</label><input id="mS" value="' + esc(subj) + '"' + (w ? "" : " readonly") + '><label class="hint" style="font-size:12.5px">본문</label><textarea id="mB" rows="18" style="min-height:360px"' + (w ? "" : " readonly") + '>' + esc(body) + '</textarea>' +
      (ml && ml.reply_note ? '<div class="banner info" style="margin:0 0 10px">회신 내용: ' + esc(ml.reply_note) + '</div>' : '') +
      '<div class="modal-actions" style="flex-wrap:wrap">' + (ml && ml.body ? '<button class="btn ghost" id="mRe" style="margin-right:auto">양식으로 다시 만들기</button>' : '') +
      '<button class="btn" id="mCopy">본문 복사</button><button class="btn" id="mOpen"' + (d.email ? "" : " disabled") + '>메일 열기</button>' +
      (w ? '<button class="btn" id="mDraft">초안 저장</button><button class="btn primary" id="mSent">발송 완료 기록</button><button class="btn" id="mReply">회신 기록</button>' : '') + '</div>', "wide");
    function cur(){ return { subject: $("#mS", m).value, body: $("#mB", m).value }; }
    $("#mx", m).onclick = closeModal;
    if ($("#mRe", m)) $("#mRe", m).onclick = function(){ var t2 = mtFor(d); $("#mS", m).value = fillTpl(t2.s, d, q, due); $("#mB", m).value = fillTpl(t2.b, d, q, due); };
    $("#mCopy", m).onclick = function(){ navigator.clipboard.writeText(cur().body).then(function(){ toast("본문을 복사했습니다."); }); };
    $("#mOpen", m).onclick = function(){ var v = cur(); window.location.href = "mailto:" + encodeURIComponent(d.email) + "?subject=" + encodeURIComponent(v.subject) + "&body=" + encodeURIComponent(v.body); };
    var base = { quarter: q, name: d.name, email: d.email || "", kind: "정정 요청", record_id: x.id };
    if ($("#mDraft", m)) $("#mDraft", m).onclick = async function(){ var v = cur(); if (await upsertMail(ml, Object.assign({}, base, v, { status: ml && ml.status !== "초안" ? ml.status : "초안" }))){ toast("초안을 저장했습니다."); closeModal(); after(); } };
    if ($("#mSent", m)) $("#mSent", m).onclick = async function(){
      var v = cur(); if (!(await upsertMail(ml, Object.assign({}, base, v, { status: "발송", sent_at: new Date().toISOString(), sent_by: me.email })))) return;
      var nd = Object.assign({}, d); if (!nd.status || nd.status === "대상 확인") nd.status = "안내 발송"; if (due && !nd.due) nd.due = due;
      var r = await sb.from("portal_records").update({ data: nd, updated_by: me.email, updated_at: new Date().toISOString() }).eq("id", x.id).select("*"); if (!r.error && r.data && r.data.length) Object.assign(x, r.data[0]);
      logp("att.violations", "mail", d.name); toast("발송 완료로 기록했습니다."); closeModal(); after();
    };
    if ($("#mReply", m)) $("#mReply", m).onclick = async function(){
      var note = window.prompt("회신 내용 요약", (ml && ml.reply_note) || ""); if (note == null) return;
      var v = cur(); if (await upsertMail(ml, Object.assign({}, base, v, { status: "회신", replied_at: new Date().toISOString(), reply_note: note }))){ toast("회신을 기록했습니다."); closeModal(); after(); }
    };
  }

  /* ---------- 대시보드 ---------- */
  /* ---------- 대시보드 (v38: 근태 기록 관리 페이지와 같은 구성) ---------- */
  var DB = { y: "", q: "", site: "", org: "", pOrg: "", pKind: "", pQ: "", pSort: "sum", sel: {} };
  var DK = [["late", "지각"], ["missing", "출퇴근 누락"], ["under", "의무근로시간 미달"], ["over", "최대근로시간 초과"]];
  var NO_ORG = "(사업부 미매칭)";
  function dOrgFn(){ var byMail = {}, byName = {}; staffRecs().forEach(function(x){ var d = x.data, o = d.org || d.division || ""; if (d.email) byMail[String(d.email).toLowerCase()] = o; if (d.target && (!byName[d.target] || !d.inactive)) byName[String(d.target).trim()] = o; });
    return function(r){ return r.org || (r.email && byMail[String(r.email).toLowerCase()]) || byName[r.name] || NO_ORG; }; }
  function dMonths(all){ return ATT.months.filter(function(m){ return (!DB.site || m.site === DB.site) && (all || ((!DB.y || m.year === +DB.y) && (!DB.q || Math.floor((m.month - 1) / 3) + 1 === +DB.q))); })
    .sort(function(a, b){ return a.year - b.year || a.month - b.month; }); }
  // 범위 안의 행: { kind, m, r, org }
  function dItems(months, orgOf, orgF){ var out = []; months.forEach(function(m){ DK.forEach(function(k){ live(m[k[0]]).forEach(function(r){ var o = orgOf(r); if (orgF && o !== orgF) return; out.push({ kind: k[0], m: m, r: r, org: o }); }); }); }); return out; }
  function dStat(items){ var s = { late: { n: 0, p: {} }, missing: { n: 0, p: {} }, under: { n: 0, p: {}, h: 0 }, over: { n: 0, p: {}, h: 0 } };
    items.forEach(function(it){ var x = s[it.kind]; x.n++; x.p[it.r.name] = 1; if (it.kind === "under") x.h += +it.r.short_h || 0; if (it.kind === "over") x.h += +it.r.over_h || 0; });
    Object.keys(s).forEach(function(k){ s[k].pn = Object.keys(s[k].p).length; s[k].h = r2(s[k].h || 0); }); return s; }
  // 표 칸 값: 지각=건, 누락=명, 미달·초과=명 (+보조값)
  function dMain(s, k){ return k === "late" ? s.late.n : s[k].pn; }
  function dSub(s, k){ return k === "late" ? s.late.pn + "명" : k === "missing" ? s.missing.n + "일" : hhm(s[k].h); }
  function dUnit(k){ return k === "late" ? "건" : "명"; }
  function ymKey(m){ return m.year + "-" + pad(m.month); }
  function dDelta(v, pv){ if (pv == null) return ""; var d = v - pv; return d === 0 ? '<span class="dlt">–</span>' : '<span class="dlt ' + (d > 0 ? "up" : "dn") + '">' + (d > 0 ? "▲" : "▼") + Math.abs(d) + '</span>'; }

  // 야간·휴(무)일 근로: 자동 필터링 결과와 함께 저장된 params.nh 를 사람별로 합침 (위반 집계와 별개)
  function dNh(months, orgOf, orgF){ var g = {}, has = false;
    (months || []).forEach(function(m){ var nh = m.params && m.params.nh; if (!nh) return; has = true;
      (nh.people || []).forEach(function(q){ var o = orgOf(q); if (orgF && o !== orgF) return;
        var x = g[q.name] || (g[q.name] = { name: q.name, org: o, dept: q.dept || "", pos: q.pos || "", night_h: 0, night_days: 0, hol_h: 0, hol_days: 0, ym: {} });
        x.night_h = r2(x.night_h + (+q.night_h || 0)); x.night_days += +q.night_days || 0; x.hol_h = r2(x.hol_h + (+q.hol_h || 0)); x.hol_days += +q.hol_days || 0;
        if ((+q.night_h || 0) > 0 || (+q.hol_h || 0) > 0) x.ym[ymKey(m)] = 1; }); });
    var people = Object.keys(g).map(function(k){ var x = g[k]; x.yms = Object.keys(x.ym).sort().map(function(z){ return z.slice(2).replace("-", "."); }); return x; });
    return { has: has, people: people, night: nhStat({ people: people }, "night"), hol: nhStat({ people: people }, "hol") }; }
  function nhRoster(title, st, kind){ var hk = kind + "_h", dk = kind + "_days", l = st.people.slice().sort(function(a, b){ return b[hk] - a[hk] || a.name.localeCompare(b.name); });
    var m = showModal('<div style="display:flex;justify-content:space-between;gap:10px"><h3>' + esc(title) + ' <span class="hint" style="font-size:13px;font-weight:400">' + st.n + '명 · 총 ' + hhm(st.tot) + ' · 평균 ' + hhm(st.avg) + '</span></h3><button class="btn sm ghost" id="rx">닫기 ✕</button></div>' +
      (l.length ? '<div class="tbl-box" style="max-height:none"><table class="rec compact res-t"><thead><tr><th>이름</th><th>사업부</th><th>부서</th><th>직책</th><th>' + (kind === "night" ? "야간" : "휴(무)일") + ' 근로일수</th><th>' + (kind === "night" ? "야간" : "휴(무)일") + ' 근로시간</th><th>해당 월</th></tr></thead><tbody>' +
        l.map(function(x){ return '<tr><td><b>' + esc(x.name) + '</b></td><td>' + esc(x.org || "") + '</td><td>' + esc(x.dept || "") + '</td><td>' + esc(x.pos || "") + '</td><td>' + (x[dk] || 0) + '</td><td class="hl">' + hhm(x[hk]) + '</td><td>' + esc((x.yms || []).join(", ")) + '</td></tr>'; }).join("") + '</tbody></table></div>' : '<p class="hint">해당 명단이 없습니다.</p>'), "wide");
    $("#rx", m).onclick = closeModal; }
  function vDash(c){
    if (!DB.init){ DB.init = 1; var lm = ATT.months.slice().sort(function(a, b){ return a.year - b.year || a.month - b.month; }).pop(); if (lm){ DB.y = String(lm.year); DB.q = String(Math.floor((lm.month - 1) / 3) + 1); } }
    var host = $("#vb"), years = {}; ATT.months.forEach(function(m){ years[m.year] = 1; });
    var ys = Object.keys(years).map(Number).sort().reverse(), orgOf = dOrgFn();
    var months = dMonths(), items = dItems(months, orgOf, DB.org), S0 = dStat(items);
    var orgs = {}; dItems(dMonths(true), orgOf, "").forEach(function(it){ orgs[it.org] = 1; }); var orgList = Object.keys(orgs).sort(function(a, b){ return a === NO_ORG ? 1 : b === NO_ORG ? -1 : a.localeCompare(b); });
    var multiY = !DB.y && ys.length > 1, scopeTxt = (DB.site || "전체 사업장") + " · " + (DB.y ? DB.y + "년" : "전체 연도") + (DB.q ? " " + DB.q + "분기" : "") + (DB.org ? " · " + DB.org : "");
    // 월별
    var byM = {}; months.forEach(function(m){ var k = ymKey(m); byM[k] = byM[k] || []; byM[k].push(m); });
    var mKeys = Object.keys(byM).sort(), mStat = {}; mKeys.forEach(function(k){ mStat[k] = dStat(dItems(byM[k], orgOf, DB.org)); });
    // 분기별
    var byQ = {}; months.forEach(function(m){ var q = quarterOf(m.year, m.month); (byQ[q] = byQ[q] || []).push(m); });
    var qKeys = Object.keys(byQ).sort(), qStat = {}; qKeys.forEach(function(q){ qStat[q] = dStat(dItems(byQ[q], orgOf, DB.org)); });
    function kpi(k, label){ return '<div class="kpi"><div class="k">' + label + '</div><div class="v">' + (months.length ? dMain(S0, k) : "-") + '<small>' + dUnit(k) + '</small></div><div class="s">' + (months.length ? dSub(S0, k) : "저장된 결과 없음") + '</div></div>'; }
    function chart(k, label){ var vals = mKeys.map(function(x){ return dMain(mStat[x], k); }), mx = Math.max.apply(null, [1].concat(vals));
      return '<section class="panel" style="margin-top:0"><div class="panel-head"><h2 style="font-size:15px">' + label + ' <span class="hint" style="font-weight:400;font-size:12px">(' + dUnit(k) + ')</span></h2></div>' + (mKeys.length ? '<div class="cols" style="--n:' + Math.max(mKeys.length, 6) + ';height:160px">' +
        mKeys.map(function(x, i){ var v = vals[i]; return '<div class="col" data-dm="' + x + '|' + k + '" style="cursor:pointer" title="' + x + ': ' + v + dUnit(k) + ' · 누르면 명단"><span class="cv2">' + (v || "") + '</span><i style="height:' + (v / mx * 100) + '%"></i><span class="cl">' + (multiY ? x.slice(2).replace("-", ".") : (+x.slice(5)) + "월") + '</span></div>'; }).join("") + '</div>' : '<p class="hint">저장된 결과가 없습니다.</p>') + '</section>'; }
    function cell(stat, k, attr){ var v = dMain(stat, k); return '<td class="n">' + (v ? '<a href="javascript:void 0" ' + attr + '="' + k + '"><b>' + v + '</b></a>' : '<span class="hint">0</span>') + ' <span class="hint" style="font-size:11px">' + (v ? dSub(stat, k) : "") + '</span>'; }
    var orgRows = orgList.filter(function(o){ return !DB.org || o === DB.org; }).map(function(o){ var st = dStat(dItems(months, orgOf, o)); return [o, st]; }).filter(function(x){ return DK.some(function(k){ return dMain(x[1], k[0]); }); });
    var hasOrgData = orgList.some(function(o){ return o !== NO_ORG; });
    // 대상자별 누적
    var per = dPersons(items);
    // ---- v39: 근태 기록 관리 페이지와 같은 화면 (카드 · 사업부별 통계 · 월별 추이 · 분기별 요약) ----
    var allMs = dMonths(true), allByM = {}; allMs.forEach(function(m){ (allByM[ymKey(m)] = allByM[ymKey(m)] || []).push(m); });
    var allStat = {}; Object.keys(allByM).forEach(function(k){ allStat[k] = dStat(dItems(allByM[k], orgOf, DB.org)); });
    var spanKeys = DB.y ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter(function(mo){ return !DB.q || Math.floor((mo - 1) / 3) + 1 === +DB.q; }).map(function(mo){ return DB.y + "-" + pad(mo); }) : mKeys.slice();
    var latest = spanKeys.filter(function(k){ return mStat[k]; }).pop() || null;
    function ymL(k){ return multiY || !DB.y ? k.slice(2).replace("-", ".") : (+k.slice(5)) + "월"; }
    function fin(k){ return (allByM[k] || []).every(function(m){ return m.params && m.params.finalId; }); }
    function tot(s){ return DK.reduce(function(a, k){ return a + dMain(s, k[0]); }, 0); }
    // v47: 상단 카드 = 선택한 범위 누적 (분기 선택 → 분기 누적, 연도만 → 연간 누적), 배지는 직전 분기(전년) 같은 범위 대비
    var perTxt = DB.y && DB.q ? DB.y.slice(2) + "년 " + DB.q + "분기 누적" : DB.y ? DB.y + "년 누적" : DB.q ? DB.q + "분기 누적(전체 연도)" : "전체 기간 누적";
    var prvTxt = DB.y && DB.q ? "직전 분기 대비" : DB.y ? "전년 대비" : "";
    function prevMs(){ if (!DB.y) return null; if (DB.q){ var pq = prevQ(DB.y + "-" + DB.q + "Q"); return allMs.filter(function(m){ return quarterOf(m.year, m.month) === pq; }); } return allMs.filter(function(m){ return m.year === +DB.y - 1; }); }
    var pMs0 = null; function pMs(){ if (pMs0 === null) pMs0 = prevMs() || []; return pMs0; }
    var pS0 = null; function pStat(){ if (pS0 === null) pS0 = pMs().length ? dStat(dItems(pMs(), orgOf, DB.org)) : false; return pS0; }
    function card(k, label){
      var has = months.length > 0, v = has ? dMain(S0, k) : null, ps = pStat(), pv = ps ? dMain(ps, k) : null;
      var vals = spanKeys.map(function(x){ return mStat[x] ? dMain(mStat[x], k) : null; }), mx = Math.max.apply(null, [1].concat(vals.map(function(x){ return x || 0; })));
      return '<div class="kc" data-kc="' + k + '" title="누르면 상세 분석이 열립니다' + (prvTxt ? " · 배지: " + prvTxt + (ps ? "" : " (비교할 저장 결과 없음)") : "") + '"><div class="kc-l">' + label + '</div>' +
        '<div class="kc-v"><b>' + (v == null ? "-" : v) + '</b>' + (v == null ? '<span class="kc-u">데이터 없음</span>' : '<span class="kc-u">' + dUnit(k) + ' · ' + perTxt + '</span>' + (prvTxt ? dBadge(pv, v, dUnit(k)) : '')) + '</div>' +
        (!has ? '<div class="kc-s">&nbsp;</div>' : k === "missing" ? '<div class="kc-s">누락 ' + S0.missing.n + '일</div>' : k !== "late" ? '<div class="kc-s">합계 ' + hhm(S0[k].h) + '</div>' : '<div class="kc-s">' + S0.late.pn + '명</div>') +
        '<div class="spark">' + spanKeys.map(function(x, i){ var y = vals[i]; return '<i class="' + (mStat[x] ? "on" : "") + '" style="height:' + (y == null ? 3 : Math.max(6, Math.round(y / mx * 100))) + '%" title="' + ymL(x) + ': ' + (y == null ? "데이터 없음" : y + dUnit(k)) + '"></i>'; }).join("") + '</div>' +
        '<div class="kc-h">자세히 보기 →</div></div>'; }
    // 사업부별 통계 (범위 누적 + 전월 대비 합계)
    var lpk = latest ? prevYm(latest) : null;
    function orgTot(k, o){ return allByM[k] ? tot(dStat(dItems(allByM[k], orgOf, o))) : null; }
    var orgTbl = '<table class="dt"><thead><tr><th>사업부</th>' + DK.map(function(k){ return '<th>' + k[1] + '<small>(' + dUnit(k[0]) + ')</small></th>'; }).join("") + '<th>합계</th><th>전월 대비(합계)</th></tr></thead><tbody>' +
      (orgRows.length ? orgRows.map(function(x){ var t = tot(x[1]), lv = latest ? orgTot(latest, x[0]) : null, pv = lpk ? orgTot(lpk, x[0]) : null;
        return '<tr data-org="' + esc(x[0]) + '"><td class="tl"><b>' + esc(x[0]) + '</b></td>' + DK.map(function(k){ var v = dMain(x[1], k[0]); return '<td>' + (v ? '<a href="javascript:void 0" data-ok="' + k[0] + '" title="' + esc(dSub(x[1], k[0])) + '">' + v + '</a>' : '<span class="z">0</span>') + '</td>'; }).join("") +
          '<td><b>' + t + '</b></td><td>' + (latest && allByM[lpk] ? dBadge(pv || 0, lv || 0, "건") : '<span class="bdg neu">-</span>') + '</td></tr>'; }).join("")
        : '<tr><td colspan="7" class="z" style="padding:18px">저장된 결과가 없습니다.</td></tr>') + '</tbody></table>';
    // 월별 추이 · 분기별 요약
    function tCell(stat, pv, k, attr){ var v = dMain(stat, k); return '<td>' + (v ? '<a href="javascript:void 0" ' + attr + '="' + k + '" title="' + esc(dSub(stat, k)) + '">' + v + '</a>' : '<span class="z">0</span>') + ' ' + dBadge(pv ? dMain(pv, k) : null, v, dUnit(k)) + '</td>'; }
    var allQ = {}; allMs.forEach(function(m){ var q = quarterOf(m.year, m.month); (allQ[q] = allQ[q] || []).push(m); });
    function prevQ(q){ var a = /^(\d{4})-(\d)Q$/.exec(q), y = +a[1], n = +a[2] - 1; if (!n){ y--; n = 4; } return y + "-" + n + "Q"; }
    // ---- 야간·휴(무)일 근로 (참고) ----
    var nhM = {}; spanKeys.concat(mKeys).forEach(function(k){ if (!nhM[k] && byM[k]) nhM[k] = dNh(byM[k], orgOf, DB.org); });
    function nhAt(k){ return byM[k] ? nhM[k] : allByM[k] ? dNh(allByM[k], orgOf, DB.org) : null; }
    var nhAll = dNh(months, orgOf, DB.org), nhLatest = (function(){ var l = mKeys.filter(function(k){ return nhM[k] && nhM[k].has; }); return l.length ? l[l.length - 1] : null; })();
    function nhCard(kind, label){ var cur = nhAll.has ? nhAll[kind] : null, pO = pMs().length ? dNh(pMs(), orgOf, DB.org) : null, pv = pO && pO.has ? pO[kind].n : null;
      var vals = spanKeys.map(function(x){ return nhM[x] && nhM[x].has ? nhM[x][kind].n : null; }), mx = Math.max.apply(null, [1].concat(vals.map(function(x){ return x || 0; })));
      return '<div class="kc" data-nhk="' + kind + '" title="누르면 명단이 열립니다"><div class="kc-l">' + label + '</div>' +
        '<div class="kc-v"><b>' + (cur ? cur.n : "-") + '</b>' + (cur ? '<span class="kc-u">명 · ' + perTxt + '</span>' + (prvTxt ? dBadge(pv, cur.n, "명") : '') : '<span class="kc-u">데이터 없음</span>') + '</div>' +
        '<div class="kc-s">' + (cur ? "총 " + hhm(cur.tot) + " · 평균 " + hhm(cur.avg) + " (1인당)" : "&nbsp;") + '</div>' +
        '<div class="spark">' + spanKeys.map(function(x, i){ var y = vals[i]; return '<i class="' + (y != null ? "on" : "") + '" style="height:' + (y == null ? 3 : Math.max(6, Math.round(y / mx * 100))) + '%" title="' + ymL(x) + ': ' + (y == null ? "데이터 없음" : y + "명") + '"></i>'; }).join("") + '</div>' +
        '<div class="kc-h">명단 보기 →</div></div>'; }
    function nhCells(st, key){ return ["night", "hol"].map(function(kind){ var x = st[kind]; return '<td>' + (x.n ? '<a href="javascript:void 0" data-nh="' + esc(key) + '|' + kind + '">' + x.n + '</a>' : '<span class="z">0</span>') + '</td><td>' + (x.n ? hhm(x.tot) : '<span class="z">-</span>') + '</td><td>' + (x.n ? hhm(x.avg) : '<span class="z">-</span>') + '</td>'; }).join(""); }
    var nhHead = '<tr><th rowspan="2">KEY</th><th colspan="3">야간 근로</th><th colspan="3">휴(무)일 근로</th></tr><tr><th>인원<small>(명)</small></th><th>총 시간</th><th>평균<small>(1인)</small></th><th>인원<small>(명)</small></th><th>총 시간</th><th>평균<small>(1인)</small></th></tr>';
    var nhOrgs = {}; nhAll.people.forEach(function(q){ (nhOrgs[q.org] = nhOrgs[q.org] || []).push(q); });
    function nhSub(list){ return { has: true, people: list, night: nhStat({ people: list }, "night"), hol: nhStat({ people: list }, "hol") }; }
    var nhSec = '<section class="panel"><div class="panel-head"><div><h2 style="font-size:15px">야간·휴(무)일 근로 <span class="hint" style="font-weight:400;font-size:12px">참고 · 위반 집계와 별개</span></h2><div class="desc">' + esc(scopeTxt) + ' · 자동 필터링 결과와 함께 저장된 집계입니다(야간 = 22:00~06:00, 휴(무)일 = 근로일이 아닌 날의 근로). 평균은 해당 인원 1인당 시간이며, 숫자를 누르면 명단이 열립니다.</div></div></div>' +
      (nhAll.has ? '<div class="kcs kcs2">' + nhCard("night", "야간 근로") + nhCard("hol", "휴(무)일 근로") + '</div>' +
        '<div class="dsec">월별</div><div class="scrollx"><table class="dt"><thead>' + nhHead.replace("KEY", "월") + '</thead><tbody>' +
        mKeys.map(function(x){ var st = nhM[x]; return '<tr><td class="tl">' + ymL(x) + '</td>' + (st && st.has ? nhCells(st, "m:" + x) : '<td colspan="6" class="z">집계 없음 (야간·휴일 집계 전에 저장된 결과 — 출퇴근 현황을 올려 다시 저장하면 표시)</td>') + '</tr>'; }).join("") +
        '<tr class="sum"><td class="tl"><b>기간 누적</b></td>' + nhCells(nhAll, "all") + '</tr></tbody></table></div>' +
        '<div class="dsec">사업부별 (기간 누적)</div><div class="scrollx"><table class="dt"><thead>' + nhHead.replace("KEY", "사업부") + '</thead><tbody>' +
        (Object.keys(nhOrgs).length ? Object.keys(nhOrgs).sort(function(a, b){ return a === NO_ORG ? 1 : b === NO_ORG ? -1 : a.localeCompare(b); }).map(function(o){ return '<tr><td class="tl"><b>' + esc(o) + '</b></td>' + nhCells(nhSub(nhOrgs[o]), "o:" + o) + '</tr>'; }).join("") : '<tr><td colspan="7" class="z" style="padding:14px">해당하는 사람이 없습니다.</td></tr>') + '</tbody></table></div>'
        : '<p class="hint">야간·휴(무)일 집계가 들어 있는 저장 결과가 없습니다. 자동 필터링에서 출퇴근 현황을 올려 결과를 다시 저장하면 여기에 표시됩니다.</p>') + '</section>';
    var h = '<div class="dash">' +
      '<div class="rec-tools dash-f">' +
      '<label>사업장<select id="dSite"><option value="">전체</option>' + sites().map(function(s){ return '<option' + (s === DB.site ? " selected" : "") + '>' + esc(s) + '</option>'; }).join("") + '</select></label>' +
      '<label>연도<select id="dY"><option value="">전체</option>' + ys.map(function(y){ return '<option' + (String(y) === String(DB.y) ? " selected" : "") + '>' + y + '</option>'; }).join("") + '</select></label>' +
      '<label>분기<select id="dQ"><option value="">전체 (1~12월)</option>' + [1, 2, 3, 4].map(function(q){ return '<option value="' + q + '"' + (String(q) === String(DB.q) ? " selected" : "") + '>' + q + '분기 (' + (q * 3 - 2) + '~' + q * 3 + '월)</option>'; }).join("") + '</select></label>' +
      '<label>사업부<select id="dOrg"><option value="">전체</option>' + orgList.map(function(o){ return '<option' + (o === DB.org ? " selected" : "") + '>' + esc(o) + '</option>'; }).join("") + '</select></label>' +
      '<span class="grow"></span><button class="btn sm" id="dXlsx">분석 자료 엑셀 (경영진 보고용)</button></div>' +
      '<p class="hint" style="font-size:12px;margin:-4px 0 12px">「저장 이력」에서 그 달의 <b>최종</b>으로 지정한 버전(없으면 가장 최근 저장본) 기준 · 제외 건은 빼고 셉니다 · ' + esc(scopeTxt) + ' · 지각은 건수, 출퇴근 누락·미달·초과는 인원입니다 · 위 카드는 선택한 범위(' + esc(perTxt) + ') 기준' + (prvTxt ? ', 배지는 ' + prvTxt : '') + '입니다.</p>' +
      '<div class="kcs">' + card("late", "지각") + card("missing", "출퇴근 누락") + card("under", "의무근로시간 미달") + card("over", "최대근로시간 초과") + '</div>' +
      '<section class="panel"><div class="panel-head"><div><h2 style="font-size:15px">사업부별 통계</h2><div class="desc">' + esc(scopeTxt) + ' 기간 누적' + (latest ? ' · 전월 대비(맨 오른쪽 열)는 ' + ymL(latest) + ' vs ' + ymL(lpk) + ' 합계 기준' + (allByM[lpk] ? '' : ' (' + ymL(lpk) + ' 저장 결과 없음)') : '') + ' · 숫자를 누르면 명단이 열립니다.</div></div></div>' +
      (hasOrgData || !orgRows.length ? '<div class="scrollx">' + orgTbl + '</div>' : '<p class="hint">재직자 현황에 인원 현황을 올리거나 자동 필터링에서 인원 현황을 올리면 사업부별로 나눠 볼 수 있습니다.</p><div class="scrollx">' + orgTbl + '</div>') + '</section>' +
      '<section class="panel"><div class="panel-head"><div><h2 style="font-size:15px">월별 추이</h2><div class="desc">' + esc(scopeTxt) + ' · 숫자 옆 배지는 직전 달 대비 증감(초록 = 감소·개선, 빨강 = 증가·악화)입니다. 숫자를 누르면 그 달·그 항목의 명단이 열립니다.</div></div></div><div class="scrollx"><table class="dt"><thead><tr><th>월</th>' + DK.map(function(k){ return '<th>' + k[1] + '<small>(' + dUnit(k[0]) + ')</small></th>'; }).join("") + '</tr></thead><tbody>' +
      (mKeys.length ? mKeys.map(function(x){ return '<tr data-ym="' + x + '"><td class="tl">' + ymL(x) + (fin(x) ? '' : ' <span class="z">(미확정)</span>') + '</td>' + DK.map(function(k){ return tCell(mStat[x], allStat[prevYm(x)], k[0], "data-mk"); }).join("") + '</tr>'; }).join("") : '<tr><td colspan="5" class="z" style="padding:18px">저장된 결과가 없습니다.</td></tr>') + '</tbody></table></div></section>' +
      '<section class="panel"><div class="panel-head"><div><h2 style="font-size:15px">분기별 요약</h2><div class="desc">분기 합계와 직전 분기 대비 증감 (한 달이라도 저장된 분기만 집계) · 숫자를 누르면 그 분기·그 항목의 명단을 사업부별로 볼 수 있습니다.</div></div></div><div class="scrollx"><table class="dt"><thead><tr><th>분기</th><th>저장된 달</th>' + DK.map(function(k){ return '<th>' + k[1] + '<small>(' + dUnit(k[0]) + ')</small></th>'; }).join("") + '</tr></thead><tbody>' +
      (qKeys.length ? qKeys.map(function(q){ var pq = prevQ(q), pv = allQ[pq] ? dStat(dItems(allQ[pq], orgOf, DB.org)) : null, ms = {}; byQ[q].forEach(function(m){ ms[m.month] = 1; });
        return '<tr data-q="' + q + '"><td class="tl">' + qLabel(q) + '</td><td>' + Object.keys(ms).sort(function(a, b){ return a - b; }).join("·") + '월</td>' + DK.map(function(k){ return tCell(qStat[q], pv, k[0], "data-qk"); }).join("") + '</tr>'; }).join("") : '<tr><td colspan="6" class="z" style="padding:18px">저장된 결과가 없습니다.</td></tr>') + '</tbody></table></div></section>' +
      nhSec +
      // 대상자별 누적 현황
      '<section class="panel"><div class="panel-head"><div><h2 style="font-size:15px">대상자별 누적 현황</h2><div class="desc">' + esc(scopeTxt) + ' · 이름을 누르면 월별 개선 추이와 상세 내역이 열립니다. 왼쪽 칸을 체크해 원하는 사람만 엑셀·PDF로 내려받을 수 있습니다.</div></div></div>' +
      '<div class="rec-tools dash-f"><label>사업부<select id="pOrg"><option value="">전체</option>' + orgList.map(function(o){ return '<option' + (o === DB.pOrg ? " selected" : "") + '>' + esc(o) + '</option>'; }).join("") + '</select></label>' +
      '<label>항목<select id="pKind"><option value="">전체</option>' + DK.map(function(k){ return '<option value="' + k[0] + '"' + (k[0] === DB.pKind ? " selected" : "") + '>' + k[1] + '</option>'; }).join("") + '</select></label>' +
      '<label>이름 검색<input id="pQ" value="' + esc(DB.pQ) + '" placeholder="이름"></label>' +
      '<label>정렬<select id="pSort">' + [["sum", "합계 많은순"], ["late", "지각 많은순"], ["missing", "출퇴근 누락 많은순"], ["under", "의무근로시간 미달 많은순"], ["over", "최대근로시간 초과 많은순"], ["name", "이름순"]].map(function(o){ return '<option value="' + o[0] + '"' + (o[0] === DB.pSort ? " selected" : "") + '>' + o[1] + '</option>'; }).join("") + '</select></label>' +
      '<span class="grow"></span><span class="hint" id="pSelN" style="font-size:12px"></span><button class="btn sm" id="pXlsx">선택 엑셀</button><button class="btn sm" id="pPdf">선택 PDF</button><button class="btn sm ghost" id="pCopy">결과 복사</button></div>' +
      '<div class="tbl-box" style="max-height:560px"><table class="dt" id="pTbl"></table></div></section>';
    if (DB.y){
      var recs = (S.recs["att.violations"] || []);
      h += '<section class="panel"><div class="panel-head"><div><h2 style="font-size:15px">분기별 조치 현황</h2><div class="desc">조치 대상 목록에서 「포함」인 인원 · 적용 단계 기준</div></div></div><div class="scrollx"><table class="dt"><thead><tr><th>분기</th><th>대상</th><th>안내</th><th>계획서 제출</th><th>면담</th><th>경고</th><th>정정 완료</th><th>메일 발송</th></tr></thead><tbody>' +
        [1, 2, 3, 4].map(function(n){ var q = DB.y + "-" + n + "Q", l = recs.filter(function(x){ return x.data.quarter === q && !x.data.exclude; }), cnt = [0, 0, 0, 0, 0, 0, 0]; l.forEach(function(x){ cnt[appliedStep(x.data)]++; });
          var sent = ATT.mails.filter(function(m){ return m.quarter === q && (m.status === "발송" || m.status === "회신"); }).length;
          return '<tr><td class="tl"><b>' + n + '분기</b></td><td>' + l.length + '</td>' + [1, 2, 3, 4].map(function(i){ return '<td>' + cnt[i] + '</td>'; }).join("") + '<td>' + l.filter(function(x){ return x.data.status === "정정 완료(제외)"; }).length + '</td><td>' + sent + '</td></tr>'; }).join("") + '</tbody></table></div></section>';
    }
    h += '</div>';
    host.innerHTML = h;
    function re(){ vDash(c); }
    $("#dSite").onchange = function(e){ DB.site = e.target.value; re(); };
    $("#dY").onchange = function(e){ DB.y = e.target.value; re(); };
    $("#dQ").onchange = function(e){ DB.q = e.target.value; re(); };
    $("#dOrg").onchange = function(e){ DB.org = e.target.value; re(); };
    $("#dXlsx").onclick = function(){ dashXlsx(months, orgOf, mKeys, mStat, qKeys, qStat, orgRows, per, scopeTxt); };
    function its(list, org, k){ return dItems(list, orgOf, org || DB.org).filter(function(it){ return it.kind === k; }); }
    $all("[data-kc]", host).forEach(function(el){ el.onclick = function(){ dDrill(el.dataset.kc, allMs, orgOf); }; });
    $all("[data-nhk]", host).forEach(function(el){ el.onclick = function(){ if (!nhAll.has) return; var kind = el.dataset.nhk; nhRoster(perTxt + " " + (kind === "night" ? "야간" : "휴(무)일") + " 근로", nhAll[kind], kind); }; });
    $all("[data-nh]", host).forEach(function(a){ a.onclick = function(){ var v = a.dataset.nh, i = v.lastIndexOf("|"), key = v.slice(0, i), kind = v.slice(i + 1), lab = kind === "night" ? "야간" : "휴(무)일", st, t;
      if (key === "all"){ st = nhAll; t = scopeTxt + " " + lab + " 근로 (기간 누적)"; } else if (key.slice(0, 2) === "m:"){ st = nhM[key.slice(2)]; t = ymL(key.slice(2)) + " " + lab + " 근로"; } else { st = nhSub(nhOrgs[key.slice(2)]); t = key.slice(2) + " · " + lab + " 근로 (" + scopeTxt + ")"; }
      if (st) nhRoster(t, st[kind], kind); }; });
    $all("[data-mk]", host).forEach(function(a){ a.onclick = function(){ var ym = a.closest("tr").dataset.ym; dRoster(ym + " " + kName(a.dataset.mk), its(byM[ym], "", a.dataset.mk)); }; });
    $all("[data-qk]", host).forEach(function(a){ a.onclick = function(){ var q = a.closest("tr").dataset.q; dRoster(qLabel(q) + " " + kName(a.dataset.qk), its(byQ[q], "", a.dataset.qk)); }; });
    $all("[data-ok]", host).forEach(function(a){ a.onclick = function(){ var o = a.closest("tr").dataset.org; dRoster(o + " · " + kName(a.dataset.ok) + " (" + scopeTxt + ")", its(months, o, a.dataset.ok)); }; });
    // 대상자별 표
    function drawP(){
      var l = per.filter(function(x){ return (!DB.pOrg || x.org === DB.pOrg) && (!DB.pKind || x[DB.pKind] > 0) && (!DB.pQ || x.name.indexOf(DB.pQ) >= 0); });
      var key = DB.pSort; l.sort(function(a, b){ return key === "name" ? a.name.localeCompare(b.name) : ((key === "sum" ? b.sum - a.sum : (b[key] - a[key]) || (b.sum - a.sum)) || a.name.localeCompare(b.name)); });
      var allOn = l.length && l.every(function(x){ return DB.sel[x.name]; });
      $("#pTbl").innerHTML = '<thead><tr><th><input type="checkbox" id="pAll"' + (allOn ? " checked" : "") + ' title="보이는 사람 전체 선택"></th><th>이름</th><th>사업부</th><th>부서</th><th>지각(건)</th><th>출퇴근 누락(일)</th><th>의무근로 미달(회 · 합계)</th><th>최대근로 초과(회 · 합계)</th><th>합계(건)</th><th>해당 월</th></tr></thead><tbody>' +
        (l.length ? l.map(function(x){ return '<tr><td><input type="checkbox" data-psel="' + esc(x.name) + '"' + (DB.sel[x.name] ? " checked" : "") + '></td><td><a href="javascript:void 0" data-pn="' + esc(x.name) + '"><b>' + esc(x.name) + '</b></a></td><td>' + esc(x.org) + '</td><td>' + esc(x.dept) + '</td><td class="n">' + (x.late || "") + '</td><td class="n">' + (x.missing || "") + '</td><td class="n">' + (x.under ? x.under + "회 · " + hhm(x.under_h) : "") + '</td><td class="n">' + (x.over ? x.over + "회 · " + hhm(x.over_h) : "") + '</td><td class="n"><b>' + x.sum + '</b></td><td style="font-size:12px">' + esc(x.yms.join(", ")) + '</td></tr>'; }).join("")
          : '<tr><td colspan="10" class="hint" style="padding:16px">해당하는 사람이 없습니다.</td></tr>') + '</tbody>';
      var n = Object.keys(DB.sel).filter(function(k){ return DB.sel[k]; }).length; $("#pSelN").textContent = n ? n + "명 선택" : "";
      $("#pAll").onchange = function(e){ l.forEach(function(x){ DB.sel[x.name] = e.target.checked; }); drawP(); };
      $all("[data-psel]", host).forEach(function(cb){ cb.onchange = function(){ DB.sel[cb.dataset.psel] = cb.checked; var n2 = Object.keys(DB.sel).filter(function(k){ return DB.sel[k]; }).length; $("#pSelN").textContent = n2 ? n2 + "명 선택" : ""; }; });
      $all("[data-pn]", host).forEach(function(a){ a.onclick = function(){ dPerson(a.dataset.pn, items); }; });
      $("#pCopy").onclick = function(){ var t = [["이름", "사업부", "부서", "지각(건)", "출퇴근 누락(일)", "미달(회)", "미달 합계", "초과(회)", "초과 합계", "합계"]].concat(l.map(function(x){ return [x.name, x.org, x.dept, x.late, x.missing, x.under, hhm(x.under_h), x.over, hhm(x.over_h), x.sum]; })).map(function(r){ return r.join("\t"); }).join("\n");
        navigator.clipboard.writeText(t).then(function(){ toast("표를 복사했습니다. 엑셀에 붙여 넣으세요."); }, function(){ alert("복사하지 못했습니다."); }); };
    }
    function selNames(){ return per.filter(function(x){ return DB.sel[x.name]; }).map(function(x){ return x.name; }); }
    $("#pOrg").onchange = function(e){ DB.pOrg = e.target.value; drawP(); };
    $("#pKind").onchange = function(e){ DB.pKind = e.target.value; drawP(); };
    $("#pQ").oninput = function(e){ DB.pQ = e.target.value.trim(); drawP(); };
    $("#pSort").onchange = function(e){ DB.pSort = e.target.value; drawP(); };
    $("#pXlsx").onclick = function(){ var n = selNames(); if (!n.length){ alert("내려받을 사람을 먼저 체크하세요."); return; } personXlsx(n, items, scopeTxt); };
    $("#pPdf").onclick = function(){ var n = selNames(); if (!n.length){ alert("내려받을 사람을 먼저 체크하세요."); return; } personPdf(n, items, scopeTxt, this); };
    drawP();
  }
  function kName(k){ return (DK.filter(function(x){ return x[0] === k; })[0] || [0, k])[1]; }
  // v39: 증감 배지 (낮을수록 좋은 지표: 감소 = 초록, 증가 = 빨강)
  function dBadge(pv, v, u){ if (pv == null || v == null) return '<span class="bdg neu">-</span>'; var d = v - pv, pct = pv === 0 ? (d > 0 ? "신규" : "") : (d > 0 ? "+" : "") + Math.round(d / pv * 100) + "%";
    return '<span class="bdg ' + (d < 0 ? "ok" : d > 0 ? "crit" : "neu") + '">' + (d > 0 ? "+" : "") + d + (u || "건") + (pct ? " (" + pct + ")" : "") + '</span>'; }
  function prevYm(k){ var y = +k.slice(0, 4), mo = +k.slice(5) - 1; if (!mo){ y--; mo = 12; } return y + "-" + pad(mo); }
  var DCOL = { late: "#2a78d6", missing: "#eb6834", under: "#1baf7a", over: "#eda100" }, DG = "month";
  function hmMin(v){ if (v == null || v === "") return 0; if (typeof v === "number") return v; var a = /(-?\d+):(\d{2})/.exec(String(v)); return a ? (+a[1]) * 60 + (+a[2]) : 0; }
  function barsHtml(items, k, unit, noDelta, attr){
    if (!items.length || items.every(function(x){ return !x.v; })) return '<p class="hint">표시할 데이터가 없습니다.</p>';
    var mx = Math.max.apply(null, [1].concat(items.map(function(x){ return x.v || 0; })));
    return '<div class="bch">' + items.map(function(x, i){ return '<div class="bc"' + (attr ? ' ' + attr + '="' + i + '" style="cursor:pointer"' : '') + ' title="' + esc(x.l) + ': ' + (x.v || 0) + unit + (attr ? " · 누르면 명단" : "") + '"><span class="bv">' + (x.v || 0).toLocaleString() + '</span><i style="height:' + Math.max(2, Math.round((x.v || 0) / mx * 100)) + '%;background:' + DCOL[k] + '"></i><span class="bl">' + esc(x.l) + '</span></div>'; }).join("") + '</div>' +
      (noDelta ? '' : '<div class="bdr">' + items.map(function(x, i){ return i ? '<span>' + esc(x.l) + ' ' + dBadge(items[i - 1].v, x.v, unit) + '</span>' : ''; }).join("") + '</div>'); }
  function dDrill(k, allMs, orgOf){
    var siteTxt = (DB.site || "전체 사업장") + (DB.org ? " · " + DB.org : "");
    function draw(m){
      var g = {}, ord = [];
      allMs.forEach(function(x){ var key = DG === "year" ? String(x.year) : DG === "quarter" ? quarterOf(x.year, x.month) : ymKey(x); if (!g[key]){ g[key] = []; ord.push(key); } g[key].push(x); });
      ord.sort();
      var items = ord.map(function(key){ var its = dItems(g[key], orgOf, DB.org).filter(function(it){ return it.kind === k; }), st = dStat(its);
        return { key: key, l: DG === "year" ? key + "년" : DG === "quarter" ? key.slice(2, 4) + "년 " + key.slice(5, 6) + "Q" : key.slice(2).replace("-", "."), v: dMain(st, k), its: its }; });
      var all = []; items.forEach(function(x){ all = all.concat(x.its); });
      var h = '<div style="display:flex;justify-content:space-between;gap:10px;border-bottom:1px solid var(--line);padding-bottom:12px;margin-bottom:14px"><div><h3 style="margin:0">' + kName(k) + ' 상세 분석</h3><div class="hint" style="font-size:12.5px">' + esc(siteTxt) + ' · 저장된 모든 기간 기준 (월별 대표 버전 — 최종, 없으면 최근 저장본)</div></div><button class="btn sm ghost" id="ddX">닫기 ✕</button></div>' +
        '<div class="gtabs">' + [["year", "연도별"], ["quarter", "분기별"], ["month", "월별"]].map(function(t){ return '<button class="' + (DG === t[0] ? "on" : "") + '" data-dg="' + t[0] + '">' + t[1] + '</button>'; }).join("") + '</div>' +
        '<div class="dsec">' + ({ year: "연도별", quarter: "분기별", month: "월별" })[DG] + ' ' + kName(k) + ' ' + (k === "late" ? "건수" : "인원") + '</div><p class="hint" style="margin:0 0 10px">막대 아래 배지는 바로 앞 기간 대비 증감입니다 (초록 = 감소·개선, 빨강 = 증가·악화). 막대를 누르면 그 기간의 명단이 열립니다.</p>' +
        barsHtml(items, k, dUnit(k), false, "data-bi");
      if (k === "late" || k === "under"){
        var B = k === "late" ? [["10분 미만", 0, 10], ["10~30분", 10, 30], ["30분~1시간", 30, 60], ["1시간 이상", 60, 1e9]] : [["1시간 미만", 0, 60], ["1~3시간", 60, 180], ["3~5시간", 180, 300], ["5시간 이상", 300, 1e9]];
        var vals = all.map(function(it){ return k === "late" ? hmMin(it.r.late) : Math.round((+it.r.short_h || 0) * 60); }).filter(function(v){ return v > 0; });
        h += '<div class="dsec">' + (k === "late" ? "지각 시간대별 분포 (지각한 시간 길이 기준)" : "구간별 미달 현황 (미달 시간 기준)") + '</div><p class="hint" style="margin:0 0 10px">위 그래프의 모든 저장 기간(월별 대표 버전)을 합산한 분포입니다.</p>' +
          barsHtml(B.map(function(b){ return { l: b[0], v: vals.filter(function(v){ return v >= b[1] && v < b[2]; }).length }; }), k, "건", true);
      }
      m.innerHTML = h;
      $("#ddX", m).onclick = closeModal;
      $all("[data-dg]", m).forEach(function(b){ b.onclick = function(){ DG = b.dataset.dg; draw(m); }; });
      $all("[data-bi]", m).forEach(function(b){ b.onclick = function(){ var x = items[+b.dataset.bi]; dRoster(x.l + " " + kName(k), x.its); }; });
    }
    draw(showModal("", "wide"));
  }
  function dPersons(items){ var g = {};
    items.forEach(function(it){ var r = it.r, x = g[r.name] = g[r.name] || { name: r.name, org: it.org, dept: r.dept || "", late: 0, missing: 0, under: 0, under_h: 0, over: 0, over_h: 0, sum: 0, ym: {} };
      if (!x.dept && r.dept) x.dept = r.dept; if (x.org === NO_ORG && it.org !== NO_ORG) x.org = it.org;
      x[it.kind]++; x.sum++; if (it.kind === "under") x.under_h = r2(x.under_h + (+r.short_h || 0)); if (it.kind === "over") x.over_h = r2(x.over_h + (+r.over_h || 0)); x.ym[ymKey(it.m)] = 1; });
    return Object.keys(g).map(function(k){ var x = g[k]; x.yms = Object.keys(x.ym).sort().map(function(s){ return s.slice(2).replace("-", "."); }); return x; }); }
  function itDetail(it){ var r = it.r; return it.kind === "late" ? (r.date || "") + " · 출근 " + (r.cin || "") + " · 지각 " + (r.late || "") : it.kind === "missing" ? (r.date || "") + " · 출근 " + (r.cin || "") + " / 퇴근 " + (r.cout || "")
    : it.kind === "under" ? (r.adj != null ? "보정 후 " + hhm(r.adj) : "실근로 " + hhm(r.actual)) + " / 기준 " + hhm(r.base) + " · 미달 " + hhm(r.short_h) : "보정 후 " + hhm(r.adj) + " / 기준 " + hhm(r.base) + " · 초과 " + hhm(r.over_h); }
  // 명단 창 (사업부별로 묶어서)
  function dRoster(title, its){
    var g = {}; its.forEach(function(it){ (g[it.org] = g[it.org] || []).push(it); });
    var m = showModal('<div style="display:flex;justify-content:space-between;gap:10px"><h3>' + esc(title) + ' <span class="hint" style="font-size:13px;font-weight:400">' + its.length + '건 · ' + Object.keys(its.reduce(function(a, it){ a[it.r.name] = 1; return a; }, {})).length + '명</span></h3><button class="btn sm ghost" id="rx">닫기 ✕</button></div>' +
      (its.length ? Object.keys(g).sort().map(function(o){ return '<h4 style="margin:12px 0 4px;font-size:13px">' + esc(o) + ' <span class="hint">' + g[o].length + '건</span></h4><div class="tbl-box" style="max-height:none"><table class="rec compact"><thead><tr><th>이름</th><th>부서</th><th>연월</th><th>상세</th><th>비고</th></tr></thead><tbody>' +
        g[o].sort(function(a, b){ return a.r.name.localeCompare(b.r.name) || String(a.r.dkey || a.r.date || "").localeCompare(String(b.r.dkey || b.r.date || "")); }).map(function(it){ return '<tr><td><a href="javascript:void 0" data-rp="' + esc(it.r.name) + '"><b>' + esc(it.r.name) + '</b></a></td><td>' + esc(it.r.dept || "") + '</td><td>' + ymKey(it.m) + '</td><td>' + esc(itDetail(it)) + '</td><td>' + esc(it.r.note || "") + '</td></tr>'; }).join("") + '</tbody></table></div>'; }).join("")
        : '<p class="hint">해당 명단이 없습니다.</p>'), "wide");
    $("#rx", m).onclick = closeModal;
    $all("[data-rp]", m).forEach(function(a){ a.onclick = function(){ dPerson(a.dataset.rp, its); }; });
  }
  // 한 사람의 월별 추이(저장된 모든 달) + 상세 내역(지금 조회 범위)
  function personSeries(name){ var orgOf = dOrgFn(), all = dItems(ATT.months.filter(function(m){ return !DB.site || m.site === DB.site; }), orgOf, "").filter(function(it){ return it.r.name === name; }), g = {};
    ATT.months.filter(function(m){ return !DB.site || m.site === DB.site; }).forEach(function(m){ g[ymKey(m)] = g[ymKey(m)] || { late: 0, missing: 0, under_h: 0, over_h: 0 }; });
    all.forEach(function(it){ var x = g[ymKey(it.m)]; if (it.kind === "under") x.under_h = r2(x.under_h + (+it.r.short_h || 0)); else if (it.kind === "over") x.over_h = r2(x.over_h + (+it.r.over_h || 0)); else x[it.kind]++; });
    return { keys: Object.keys(g).sort(), g: g, org: (all[0] || {}).org || "" }; }
  function personHtml(name, items, scopeTxt){
    var s = personSeries(name), mine = items.filter(function(it){ return it.r.name === name; }), info = mine[0] ? mine[0].r : {}, org = (mine[0] || {}).org || s.org;
    var mx = { late: 1, missing: 1, under_h: 1, over_h: 1 }; s.keys.forEach(function(k){ Object.keys(mx).forEach(function(f){ mx[f] = Math.max(mx[f], s.g[k][f]); }); });
    function bar(v, f, fmt){ return '<div class="pbar"><i style="width:' + Math.round(v / mx[f] * 100) + '%"></i><span>' + (v ? fmt(v) : "") + '</span></div>'; }
    var id = function(v){ return v; };
    return '<div class="hint" style="font-size:12.5px">' + esc([org, info.dept, info.emp].filter(Boolean).join(" · ")) + '</div>' +
      '<h4 style="margin:12px 0 6px;font-size:13.5px">월별 개선 추이 <span class="hint" style="font-weight:400">(저장된 모든 달' + (DB.site ? " · " + esc(DB.site) : "") + ')</span></h4>' +
      '<div class="tbl-box" style="max-height:none"><table class="rec compact ptrend"><thead><tr><th>연월</th><th>지각(건)</th><th>출퇴근 누락(일)</th><th>의무근로 미달</th><th>최대근로 초과</th></tr></thead><tbody>' +
      s.keys.map(function(k){ var x = s.g[k]; return '<tr><td>' + k + '</td><td>' + bar(x.late, "late", id) + '</td><td>' + bar(x.missing, "missing", id) + '</td><td>' + bar(x.under_h, "under_h", hhm) + '</td><td>' + bar(x.over_h, "over_h", hhm) + '</td></tr>'; }).join("") + '</tbody></table></div>' +
      DK.map(function(k){ var l = mine.filter(function(it){ return it.kind === k[0]; }).sort(function(a, b){ return ymKey(a.m).localeCompare(ymKey(b.m)) || String(a.r.dkey || a.r.date || "").localeCompare(String(b.r.dkey || b.r.date || "")); }); if (!l.length) return "";
        return '<h4 style="margin:14px 0 4px;font-size:13px">' + k[1] + ' (' + l.length + '건) <span class="hint" style="font-weight:400">' + esc(scopeTxt || "") + '</span></h4><div class="tbl-box" style="max-height:none"><table class="rec compact"><thead><tr><th>연월</th><th>상세</th><th>비고</th></tr></thead><tbody>' +
          l.map(function(it){ return '<tr><td>' + ymKey(it.m) + '</td><td>' + esc(itDetail(it)) + '</td><td>' + esc(it.r.note || "") + '</td></tr>'; }).join("") + '</tbody></table></div>'; }).join("");
  }
  function dPerson(name, items){
    var scopeTxt = (DB.site || "전체 사업장") + " · " + (DB.y ? DB.y + "년" : "전체 연도") + (DB.q ? " " + DB.q + "분기" : "");
    var m = showModal('<div style="display:flex;justify-content:space-between;gap:10px;align-items:start"><h3 style="font-size:18px">' + esc(name) + ' 상세 내역</h3><div style="display:flex;gap:6px"><button class="btn sm" id="ppx">엑셀</button><button class="btn sm" id="ppp">PDF</button><button class="btn sm ghost" id="rx">닫기 ✕</button></div></div>' + personHtml(name, items, scopeTxt), "wide");
    $("#rx", m).onclick = closeModal;
    $("#ppx", m).onclick = function(){ personXlsx([name], items, scopeTxt); };
    $("#ppp", m).onclick = function(){ personPdf([name], items, scopeTxt, this); };
  }
  function personXlsx(names, items, scopeTxt){
    if (!window.XLSX){ alert("엑셀 도구를 불러오지 못했습니다."); return; }
    var per = dPersons(items).filter(function(x){ return names.indexOf(x.name) >= 0; }), wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["조회 범위", scopeTxt], [], ["이름", "사업부", "부서", "지각(건)", "출퇴근 누락(일)", "미달(회)", "미달 합계", "초과(회)", "초과 합계", "합계(건)", "해당 월"]].concat(per.map(function(x){ return [x.name, x.org, x.dept, x.late, x.missing, x.under, hhm(x.under_h), x.over, hhm(x.over_h), x.sum, x.yms.join(", ")]; }))), "누적 현황");
    var tr = [["이름", "연월", "지각(건)", "출퇴근 누락(일)", "의무근로 미달", "최대근로 초과"]]; names.forEach(function(n){ var s = personSeries(n); s.keys.forEach(function(k){ var x = s.g[k]; tr.push([n, k, x.late, x.missing, hhm(x.under_h), hhm(x.over_h)]); }); });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(tr), "월별 추이");
    var dt = [["이름", "사업부", "연월", "항목", "상세", "비고"]]; items.filter(function(it){ return names.indexOf(it.r.name) >= 0; }).sort(function(a, b){ return a.r.name.localeCompare(b.r.name) || ymKey(a.m).localeCompare(ymKey(b.m)); }).forEach(function(it){ dt.push([it.r.name, it.org, ymKey(it.m), kName(it.kind), itDetail(it), it.r.note || ""]); });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(dt), "상세 내역");
    XLSX.writeFile(wb, "근태 대상자별 현황_" + (names.length === 1 ? names[0] : names.length + "명") + "_" + todayStr() + ".xlsx");
    logp("att.violations", "export", "대상자별 엑셀 " + names.length + "명");
  }
  function loadScriptOnce(src){ return new Promise(function(ok, no){ if (document.querySelector('script[src="' + src + '"]')){ ok(); return; } var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = function(){ no(new Error("불러오기 실패")); }; document.head.appendChild(s); }); }
  // 한 사람당 한 장(길면 여러 장) PDF
  async function personPdf(names, items, scopeTxt, btn){
    var old = btn ? btn.textContent : ""; if (btn){ btn.disabled = true; btn.textContent = "PDF 만드는 중…"; }
    try {
      await loadScriptOnce("https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js");
      await loadScriptOnce("https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js");
      var pdf = new window.jspdf.jsPDF({ unit: "pt", format: "a4" }), W = pdf.internal.pageSize.getWidth(), H = pdf.internal.pageSize.getHeight(), mg = 28, first = true;
      for (var i = 0; i < names.length; i++){
        var box = document.createElement("div"); box.className = "pdf-page";
        box.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:end;border-bottom:2px solid #222;padding-bottom:6px;margin-bottom:6px"><h2 style="margin:0;font-size:20px">' + esc(names[i]) + ' · 근태 현황</h2><span style="font-size:11px;color:#666">' + esc(scopeTxt) + ' · 출력 ' + todayStr() + '</span></div>' + personHtml(names[i], items, scopeTxt);
        document.body.appendChild(box);
        var cv = await window.html2canvas(box, { scale: 2, backgroundColor: "#ffffff" }); box.remove();
        var iw = W - mg * 2, ph = (H - mg * 2) * cv.width / iw, y = 0;
        while (y < cv.height){
          var sh = Math.min(ph, cv.height - y), pc = document.createElement("canvas"); pc.width = cv.width; pc.height = sh; pc.getContext("2d").drawImage(cv, 0, y, cv.width, sh, 0, 0, cv.width, sh);
          if (!first) pdf.addPage(); first = false; pdf.addImage(pc.toDataURL("image/jpeg", 0.9), "JPEG", mg, mg, iw, sh * iw / cv.width); y += sh;
        }
      }
      pdf.save("근태 대상자별 현황_" + (names.length === 1 ? names[0] : names.length + "명") + "_" + todayStr() + ".pdf");
      logp("att.violations", "export", "대상자별 PDF " + names.length + "명");
    } catch(err){
      // 도구를 못 불러오면 인쇄 창으로(「PDF로 저장」 선택)
      var w = window.open("", "_blank"); if (!w){ alert("PDF를 만들지 못했습니다: " + err.message); return; }
      w.document.write('<html><head><meta charset="utf-8"><title>근태 대상자별 현황</title><style>body{font-family:sans-serif;font-size:12px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:3px 5px;text-align:left}.pbar i{display:inline-block;height:8px;background:#888;margin-right:4px}.pg{page-break-after:always}</style></head><body>' +
        names.map(function(n){ return '<div class="pg"><h2>' + esc(n) + ' · 근태 현황</h2><div style="color:#666">' + esc(scopeTxt) + '</div>' + personHtml(n, items, scopeTxt) + '</div>'; }).join("") + '</body></html>');
      w.document.close(); w.focus(); w.print();
    } finally { if (btn){ btn.disabled = false; btn.textContent = old; } }
  }
  function dashXlsx(months, orgOf, mKeys, mStat, qKeys, qStat, orgRows, per, scopeTxt){
    if (!window.XLSX){ alert("엑셀 도구를 불러오지 못했습니다."); return; }
    var wb = XLSX.utils.book_new(), hd = ["지각(건)", "지각(명)", "출퇴근 누락(명)", "출퇴근 누락(일)", "미달(명)", "미달 합계", "초과(명)", "초과 합계"];
    function vals(s){ return [s.late.n, s.late.pn, s.missing.pn, s.missing.n, s.under.pn, hhm(s.under.h), s.over.pn, hhm(s.over.h)]; }
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["조회 범위", scopeTxt], [], ["연월"].concat(hd)].concat(mKeys.map(function(k){ return [k].concat(vals(mStat[k])); }))), "월별 추이");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["분기"].concat(hd)].concat(qKeys.map(function(q){ return [qLabel(q)].concat(vals(qStat[q])); }))), "분기별 요약");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["사업부"].concat(hd)].concat(orgRows.map(function(x){ return [x[0]].concat(vals(x[1])); }))), "사업부별 통계");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["이름", "사업부", "부서", "지각(건)", "출퇴근 누락(일)", "미달(회)", "미달 합계", "초과(회)", "초과 합계", "합계(건)", "해당 월"]].concat(per.sort(function(a, b){ return b.sum - a.sum; }).map(function(x){ return [x.name, x.org, x.dept, x.late, x.missing, x.under, hhm(x.under_h), x.over, hhm(x.over_h), x.sum, x.yms.join(", ")]; }))), "대상자별 누적");
    var nA = dNh(months, orgOf, DB.org);
    if (nA.has) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["조회 범위", scopeTxt], ["야간 근로", nA.night.n + "명", "총 " + hhm(nA.night.tot), "평균 " + hhm(nA.night.avg)], ["휴(무)일 근로", nA.hol.n + "명", "총 " + hhm(nA.hol.tot), "평균 " + hhm(nA.hol.avg)], [],
      ["이름", "사업부", "부서", "직책", "야간 근로일수", "야간 근로시간", "휴(무)일 근로일수", "휴(무)일 근로시간", "해당 월"]].concat(nA.people.sort(function(a, b){ return a.name.localeCompare(b.name); }).map(function(x){ return [x.name, x.org, x.dept, x.pos, x.night_days, hhm(x.night_h), x.hol_days, hhm(x.hol_h), x.yms.join(", ")]; }))), "야간·휴일 근로");
    XLSX.writeFile(wb, "근태 분석 자료_" + scopeTxt.replace(/[\\\/:*?"<>|]/g, "") + ".xlsx"); logp("att.violations", "export", "대시보드 분석 자료");
  }

  /* =====================================================================
     ADMIN (portal permissions)
     ===================================================================== */
  function permKeys(){
    var g = [{ name: "홈", keys: HOME_KEYS }];
    CATS.forEach(function(c){ g.push({ name: c.name, keys: c.menus.map(function(m){ return [c.id + "." + m[0], m[1]]; }) }); });
    return g;
  }
  /* =====================================================================
     전체 내려받기(관리자): 매뉴얼 → Word(.docx, 편집 가능) · 자료 → Excel · 첨부파일 원본 · 원본 데이터 JSON → ZIP 하나
     ===================================================================== */
  function loadLib(src, test){ return test() ? Promise.resolve() : new Promise(function(res, rej){ var s = document.createElement("script"); s.src = src; s.onload = function(){ res(); }; s.onerror = function(){ rej(new Error(src + " 를 불러오지 못했습니다")); }; document.head.appendChild(s); }); }
  async function fetchAllRows(table, order){ var out = [], from = 0; for (;;){ var q = sb.from(table).select("*").range(from, from + 999); if (order) q = q.order(order); var r = await q; if (r.error) throw new Error(table + ": " + r.error.message); out = out.concat(r.data || []); if (!r.data || r.data.length < 1000) break; from += 1000; } return out; }
  function safeName(s){ return String(s || "").replace(/[\\\/:*?"<>|]/g, "_").replace(/\s+/g, " ").trim().slice(0, 80) || "이름없음"; }
  /* ---------- HTML → Word(docx) 변환 ---------- */
  function htmlToDocx(D, html, baseLevel){
    var H = [D.HeadingLevel.HEADING_1, D.HeadingLevel.HEADING_2, D.HeadingLevel.HEADING_3, D.HeadingLevel.HEADING_4, D.HeadingLevel.HEADING_5, D.HeadingLevel.HEADING_6];
    var NOTE = { info: "EFF6FF", tip: "ECFDF5", warn: "FFFBEB", danger: "FEF2F2" };
    function hex(c){ if (!c) return null; c = String(c).trim(); var m = c.match(/^#([0-9a-f]{6})$/i); if (m) return m[1]; m = c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i); if (m) return [m[1], m[2], m[3]].map(function(v){ return (+v).toString(16).padStart(2, "0"); }).join(""); if (/danger/.test(c)) return "B91C1C"; if (/accent/.test(c)) return "1D4ED8"; return null; }
    function runs(node, st, out){
      node.childNodes.forEach(function(n){
        if (n.nodeType === 3){ var t = n.nodeValue.replace(/\s+/g, " "); if (t) out.push(new D.TextRun({ text: t, bold: st.b, italics: st.i, underline: st.u ? {} : undefined, strike: st.s, color: st.color || undefined, size: st.size || undefined, shading: st.bg ? { type: D.ShadingType.CLEAR, fill: st.bg, color: "auto" } : undefined })); return; }
        if (n.nodeType !== 1) return; var tg = n.tagName, s2 = Object.assign({}, st);
        if (tg === "BR"){ out.push(new D.TextRun({ text: "", break: 1 })); return; }
        if (tg === "IMG"){ out.push(new D.TextRun({ text: "[이미지]", italics: true, color: "6B7280" })); return; }
        if (/^(B|STRONG|TH)$/.test(tg)) s2.b = true; if (/^(I|EM)$/.test(tg)) s2.i = true; if (tg === "U") s2.u = true; if (/^(S|STRIKE|DEL)$/.test(tg)) s2.s = true;
        var cl = n.className || ""; if (/\bred\b/.test(cl)) s2.color = "B91C1C"; if (/\bblue\b/.test(cl)) s2.color = "1D4ED8"; if (/fs-s/.test(cl)) s2.size = 18; if (/fs-l/.test(cl)) s2.size = 26; if (/fs-xl/.test(cl)) s2.size = 30;
        if (n.style){ var c1 = hex(n.style.color); if (c1) s2.color = c1; var b1 = hex(n.style.backgroundColor); if (b1) s2.bg = b1; }
        if (tg === "A" && /^https?:/i.test(n.getAttribute("href") || "")){ var kids = []; runs(n, Object.assign({}, s2, { u: true, color: "1D4ED8" }), kids); out.push(new D.ExternalHyperlink({ link: n.getAttribute("href"), children: kids.length ? kids : [new D.TextRun({ text: n.getAttribute("href") })] })); return; }
        if (/^(UL|OL|TABLE|DIV|P|H[1-6]|DETAILS|DL)$/.test(tg)) return;   // 블록은 바깥에서 처리
        runs(n, s2, out);
      });
      return out;
    }
    function isInlineOnly(el){ return ![].some.call(el.childNodes, function(n){ return n.nodeType === 1 && /^(P|DIV|UL|OL|TABLE|H[1-6]|DETAILS|DL|HR)$/.test(n.tagName); }); }
    function para(el, opt){ opt = opt || {}; var rs = runs(el, opt.st || {}, []); if (!rs.length && !opt.keepEmpty) return null;
      var al = el.style && el.style.textAlign; return new D.Paragraph({ children: rs, heading: opt.heading, bullet: opt.bullet, alignment: al === "center" ? D.AlignmentType.CENTER : al === "right" ? D.AlignmentType.RIGHT : al === "justify" ? D.AlignmentType.JUSTIFIED : undefined, spacing: { after: 80 }, indent: opt.indent ? { left: opt.indent } : undefined }); }
    function cellKids(el){ var k = isInlineOnly(el) ? [para(el, { keepEmpty: true })] : blocks(el, []); return k.filter(Boolean).length ? k.filter(Boolean) : [new D.Paragraph("")]; }
    function table(tb){
      var rows = [].slice.call(tb.rows);
      return new D.Table({ width: { size: 100, type: D.WidthType.PERCENTAGE }, rows: rows.map(function(tr){ return new D.TableRow({ tableHeader: tr.parentNode.tagName === "THEAD", children: [].map.call(tr.cells, function(td){
        var bg = hex(td.style && td.style.backgroundColor) || (td.tagName === "TH" ? "F3F4F6" : null), va = td.style && td.style.verticalAlign;
        return new D.TableCell({ children: cellKids(td), columnSpan: td.colSpan > 1 ? td.colSpan : undefined, rowSpan: td.rowSpan > 1 ? td.rowSpan : undefined, shading: bg ? { fill: bg, type: D.ShadingType.CLEAR, color: "auto" } : undefined,
          verticalAlign: va === "middle" ? D.VerticalAlign.CENTER : va === "bottom" ? D.VerticalAlign.BOTTOM : undefined, margins: { top: 60, bottom: 60, left: 100, right: 100 } }); }) }); }) });
    }
    function boxed(children, fill){ return new D.Table({ width: { size: 100, type: D.WidthType.PERCENTAGE }, rows: [new D.TableRow({ children: [new D.TableCell({ children: children.length ? children : [new D.Paragraph("")], shading: { fill: fill, type: D.ShadingType.CLEAR, color: "auto" }, margins: { top: 100, bottom: 100, left: 160, right: 160 } })] })] }); }
    function list(el, level, out){ var n = 0, ordered = el.tagName === "OL";
      [].forEach.call(el.children, function(li){ if (li.tagName !== "LI") return; n++;
        var inl = document.createElement("span"), nested = [];
        [].forEach.call(li.childNodes, function(c){ if (c.nodeType === 1 && /^(UL|OL)$/.test(c.tagName)) nested.push(c); else if (c.nodeType === 1 && /^(P|DIV)$/.test(c.tagName)){ inl.appendChild(c.cloneNode(true)); inl.appendChild(document.createElement("br")); } else inl.appendChild(c.cloneNode(true)); });
        var rs = runs(inl, {}, []); while (rs.length && rs[rs.length - 1].__brk) rs.pop();
        if (ordered) rs.unshift(new D.TextRun({ text: n + ". " }));
        out.push(new D.Paragraph({ children: rs, bullet: ordered ? undefined : { level: Math.min(level, 8) }, indent: ordered ? { left: 360 * (level + 1), hanging: 260 } : undefined, spacing: { after: 40 } }));
        nested.forEach(function(nl){ list(nl, level + 1, out); }); });
      return out; }
    function blocks(root, out){
      [].forEach.call(root.childNodes, function(n){
        if (n.nodeType === 3){ if (n.nodeValue.trim()) out.push(new D.Paragraph({ children: [new D.TextRun(n.nodeValue.trim())] })); return; }
        if (n.nodeType !== 1) return; var tg = n.tagName, cl = n.className || "";
        var hm = tg.match(/^H([1-6])$/); if (hm){ var lv = Math.min(5, baseLevel + (+hm[1] - 2)); out.push(para(n, { heading: H[Math.max(0, lv)] })); return; }
        if (tg === "P"){ var p = para(n); if (p) out.push(p); return; }
        if (tg === "UL" || tg === "OL"){ list(n, 0, out); return; }
        if (tg === "TABLE"){ out.push(table(n)); out.push(new D.Paragraph("")); return; }
        if (tg === "HR"){ out.push(new D.Paragraph({ border: { bottom: { color: "D1D5DB", space: 1, style: D.BorderStyle.SINGLE, size: 6 } } })); return; }
        if (tg === "DETAILS"){ var sm = n.querySelector("summary"); if (sm) out.push(new D.Paragraph({ children: [new D.TextRun({ text: "▸ " + sm.textContent.trim(), bold: true })], spacing: { before: 120, after: 60 } }));
          var bd = n.querySelector(".acc-b") || n; var tmp = []; [].forEach.call(bd.childNodes, function(c){ if (c !== sm) tmp.push(c); }); var holder = document.createElement("div"); tmp.forEach(function(c){ holder.appendChild(c.cloneNode(true)); }); blocks(holder, out); return; }
        if (tg === "DIV" && /\bnote\b/.test(cl)){ var k = (cl.match(/\b(info|tip|warn|danger)\b/) || [0, "info"])[1], inner = [];
          var copy = n.cloneNode(true), nt = copy.querySelector(".nt"); if (nt){ inner.push(new D.Paragraph({ children: [new D.TextRun({ text: nt.textContent.trim(), bold: true })] })); nt.remove(); }
          if (isInlineOnly(copy)){ var pp = para(copy); if (pp) inner.push(pp); } else blocks(copy, inner); out.push(boxed(inner, NOTE[k])); out.push(new D.Paragraph("")); return; }
        if (tg === "DL"){ var rows2 = [].slice.call(n.querySelectorAll(":scope > div")).map(function(r){ var dt = r.querySelector("dt"), dd = r.querySelector("dd"); return new D.TableRow({ children: [new D.TableCell({ children: [new D.Paragraph({ children: [new D.TextRun({ text: dt ? dt.textContent.trim() : "", bold: true })] })], shading: { fill: "F3F4F6", type: D.ShadingType.CLEAR, color: "auto" }, width: { size: 25, type: D.WidthType.PERCENTAGE } }), new D.TableCell({ children: dd ? cellKids(dd) : [new D.Paragraph("")] })] }); });
          if (rows2.length){ out.push(new D.Table({ width: { size: 100, type: D.WidthType.PERCENTAGE }, rows: rows2 })); out.push(new D.Paragraph("")); } return; }
        if (tg === "H4" || (tg === "DIV" && /kv-card\b/.test(cl) && false)) return;
        if (tg === "DIV" || tg === "SECTION" || tg === "ARTICLE" || tg === "SPAN" && !isInlineOnly(n)){ if (isInlineOnly(n)){ var pd = para(n); if (pd) out.push(pd); } else blocks(n, out); return; }
        var pi = para(n); if (pi) out.push(pi);
      });
      return out;
    }
    var t = document.createElement("template"); t.innerHTML = cleanHtml(html || ""); var host = document.createElement("div"); host.appendChild(t.content.cloneNode(true));
    return blocks(host, []);
  }
  async function manualDocx(D, c, pages){
    var list = flatPages(pages), kids = [], lastGrp = null;
    var mName = /매뉴얼/.test(c.name) ? c.name : c.name + " 매뉴얼"; kids.push(new D.Paragraph({ text: mName, heading: D.HeadingLevel.TITLE }));
    kids.push(new D.Paragraph({ children: [new D.TextRun({ text: "HRM팀 노무관리파트 업무포털에서 내려받음 · " + todayStr() + " · 문서 " + list.length + "개", color: "6B7280", size: 18 })] }));
    kids.push(new D.TableOfContents("목차", { hyperlink: true, headingStyleRange: "1-3" }));
    kids.push(new D.Paragraph({ children: [new D.TextRun({ text: "※ 목차가 비어 보이면 Word에서 목차를 마우스 오른쪽 버튼 › 「필드 업데이트」를 누르세요.", color: "6B7280", size: 18 })] }));
    list.forEach(function(p){
      if (p.grp !== lastGrp){ lastGrp = p.grp; kids.push(new D.Paragraph({ text: p.grp || "기타", heading: D.HeadingLevel.HEADING_1, pageBreakBefore: true })); }
      var depth = tocDepth(list, p), lv = Math.min(4, 1 + depth);
      kids.push(new D.Paragraph({ text: p.title, heading: [D.HeadingLevel.HEADING_1, D.HeadingLevel.HEADING_2, D.HeadingLevel.HEADING_3, D.HeadingLevel.HEADING_4, D.HeadingLevel.HEADING_5][lv] }));
      if (p.lead) kids.push(new D.Paragraph({ children: [new D.TextRun({ text: p.lead, italics: true, color: "4B5563" })] }));
      kids.push(new D.Paragraph({ children: [new D.TextRun({ text: "최종 수정 " + String(p.updated_at || "").slice(0, 10) + (p.updated_by ? " · " + p.updated_by : ""), color: "9CA3AF", size: 16 })] }));
      try { htmlToDocx(D, p.body_html || "", lv + 1).forEach(function(k){ kids.push(k); }); } catch(e){ kids.push(new D.Paragraph({ children: [new D.TextRun({ text: "[변환 오류: " + e.message + "]", color: "B91C1C" })] })); }
    });
    var doc = new D.Document({ creator: "HRM 노무관리파트 업무포털", title: mName, features: { updateFields: true },
      styles: { default: { document: { run: { font: "맑은 고딕", size: 21 } } } },
      sections: [{ properties: { page: { margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } }, children: kids }] });
    return D.Packer.toBlob(doc);
  }
  function fieldLabels(cat, menu){ var m = {}; Object.keys(REC_DEF).forEach(function(k){ var d = REC_DEF[k]; if (d.menu === menu && d.fields) d.fields.forEach(function(f){ if (!m[f[0]]) m[f[0]] = f[1]; }); }); return m; }
  function flatVal(v){ if (v == null) return ""; if (typeof v === "object") return JSON.stringify(v); return v; }
  function sheetFromRows(rows, labels, extraCols){
    var keys = []; rows.forEach(function(r){ Object.keys(r).forEach(function(k){ if (keys.indexOf(k) < 0) keys.push(k); }); });
    var pref = Object.keys(labels || {}); keys.sort(function(a, b){ var ia = pref.indexOf(a), ib = pref.indexOf(b); return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib); });
    var aoa = [keys.map(function(k){ return (labels && labels[k]) || k; })].concat(rows.map(function(r){ return keys.map(function(k){ var v = flatVal(r[k]); return typeof v === "string" && v.length > 32000 ? v.slice(0, 32000) : v; }); }));
    var ws = XLSX.utils.aoa_to_sheet(aoa); ws["!cols"] = keys.map(function(k){ return { wch: /content|note|body|summary|question|result/.test(k) ? 50 : 14 }; }); return ws;
  }
  function collectPaths(o, out){ if (!o || typeof o !== "object") return out; if (Array.isArray(o)){ o.forEach(function(x){ collectPaths(x, out); }); return out; }
    if (typeof o.path === "string" && o.path && !/^https?:/.test(o.path)) out.push({ path: o.path, name: o.name || o.path.split("/").pop() });
    Object.keys(o).forEach(function(k){ if (k !== "path") collectPaths(o[k], out); }); return out; }
  async function exportAll(opt, log){
    log("필요한 도구를 불러오는 중…");
    await loadLib("https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js", function(){ return !!window.JSZip; });
    if (opt.manual) await loadLib("https://cdn.jsdelivr.net/npm/docx@8.5.0/build/index.umd.js", function(){ return !!window.docx; });
    if (!window.XLSX) throw new Error("엑셀 도구를 불러오지 못했습니다. 새로고침 후 다시 시도하세요.");
    var zip = new JSZip(), stamp = todayStr(), root = zip.folder("HRM노무관리파트_업무포털_" + stamp);
    log("데이터를 읽는 중…");
    var T = {}, tables = [["portal_pages", "sort"], ["portal_records", "created_at"], ["portal_org", "sort"], ["portal_faq", "sort"], ["portal_events", "start_date"], ["portal_staff", "sort"], ["portal_att_settings"], ["portal_att_months"], ["portal_att_mails"], ["portal_access", "email"]];
    for (var i = 0; i < tables.length; i++){ try { T[tables[i][0]] = await fetchAllRows(tables[i][0], tables[i][1]); } catch(e){ T[tables[i][0]] = []; log("· " + e.message + " (건너뜀)"); } }
    var pages = T.portal_pages, recs = T.portal_records.filter(function(x){ return !(x.cat === "att" && x.menu === "_backup"); });
    if (opt.manual){
      var mf = root.folder("1_매뉴얼(Word)"), cats = CATS.filter(function(c){ return pages.some(function(p){ return p.cat === c.id && p.menu === "manual"; }); });
      for (var j = 0; j < cats.length; j++){ var c = cats[j], ps = pages.filter(function(p){ return p.cat === c.id && p.menu === "manual"; }).sort(function(a, b){ return a.grp_sort - b.grp_sort || a.sort - b.sort; });
        log("매뉴얼 Word 만드는 중… " + c.name + " (" + ps.length + "개 문서)");
        mf.file(pad(j + 1) + "_" + safeName(/매뉴얼/.test(c.name) ? c.name : c.name + " 매뉴얼") + ".docx", await manualDocx(window.docx, c, ps)); }
    }
    if (opt.data){
      log("현황 자료 엑셀 만드는 중…");
      var df = root.folder("2_현황자료(Excel)"), byCat = {};
      recs.forEach(function(x){ (byCat[x.cat] = byCat[x.cat] || []).push(x); });
      Object.keys(byCat).forEach(function(cat){ var c = catById(cat), wb = XLSX.utils.book_new(), groups = {};
        byCat[cat].forEach(function(x){ var k = x.menu + (x.data && x.data.list ? "·" + x.data.list : ""); (groups[k] = groups[k] || []).push(x); });
        Object.keys(groups).sort().forEach(function(k){ var menu = k.split("·")[0], c2 = c && c.menus.filter(function(m){ return m[0] === menu; })[0], nm = (c2 ? c2[1] : menu) + (k.indexOf("·") > 0 ? "·" + k.split("·")[1] : "");
          var rows = groups[k].map(function(x){ return Object.assign({}, x.data, { _등록일: String(x.created_at || "").slice(0, 10), _수정일: String(x.updated_at || "").slice(0, 10), _수정자: x.updated_by || "" }); });
          var sn = safeName(nm).replace(/[\[\]]/g, "").slice(0, 28), base = sn, q = 2; while (wb.SheetNames.indexOf(sn) >= 0) sn = base + "(" + (q++) + ")";
          XLSX.utils.book_append_sheet(wb, sheetFromRows(rows, fieldLabels(cat, menu)), sn); });
        df.file(safeName(c ? c.name : cat === "home" ? "홈(법령정보 등)" : cat) + ".xlsx", XLSX.write(wb, { type: "array", bookType: "xlsx" })); });
      var wb2 = XLSX.utils.book_new();
      [["업무분장", T.portal_org], ["FAQ", T.portal_faq], ["캘린더", T.portal_events], ["담당자 목록", T.portal_staff], ["근태 설정", T.portal_att_settings], ["근태 월별", T.portal_att_months], ["근태 메일", T.portal_att_mails]].forEach(function(s){ if (s[1] && s[1].length) XLSX.utils.book_append_sheet(wb2, sheetFromRows(s[1], {}), s[0]); });
      if (wb2.SheetNames.length) df.file("홈·근태 기타 자료.xlsx", XLSX.write(wb2, { type: "array", bookType: "xlsx" }));
    }
    if (opt.files){
      var paths = collectPaths([recs, T.portal_faq, T.portal_att_months, T.portal_org], []), seen = {}, ff = root.folder("3_첨부파일"), ok = 0, fail = 0;
      paths = paths.filter(function(p){ if (seen[p.path]) return false; seen[p.path] = 1; return true; });
      for (var k = 0; k < paths.length; k++){ if (k % 5 === 0) log("첨부파일 받는 중… " + (k + 1) + " / " + paths.length);
        try { var dl = await sb.storage.from(BUCKET).download(paths[k].path); if (dl.error) throw dl.error; ff.file(paths[k].path.split("/").map(safeName).join("/"), dl.data); ok++; } catch(e){ fail++; } }
      log("첨부파일 " + ok + "개" + (fail ? " (받지 못한 파일 " + fail + "개)" : ""));
    }
    if (opt.json){ var jf = root.folder("4_원본데이터(JSON)"); Object.keys(T).forEach(function(k){ jf.file(k + ".json", JSON.stringify(k === "portal_access" ? T[k].map(function(u){ return { email: u.email, name: u.name, team: u.team, perms: u.perms }; }) : T[k], null, 1)); }); }
    root.file("읽어보기.txt", "HRM 노무관리파트 업무포털 전체 내려받기 (" + stamp + ")\r\n\r\n1_매뉴얼(Word): 카테고리별 매뉴얼. Word에서 바로 복사·수정할 수 있습니다. PDF가 필요하면 Word에서 「다른 이름으로 저장 › PDF」.\r\n   목차는 Word에서 목차를 마우스 오른쪽 버튼 › 필드 업데이트를 누르면 채워집니다.\r\n2_현황자료(Excel): 카테고리별 엑셀, 메뉴(목록)별 시트. 열 제목이 영문인 칸은 계산 결과 등 보조 값입니다.\r\n3_첨부파일: 기록·문서에 올린 원본 파일(저장소 경로 그대로).\r\n4_원본데이터(JSON): 다른 시스템으로 옮기거나 복원할 때 쓰는 전체 데이터.\r\n\r\n※ 인사 개인정보가 들어 있으니 보관·전달에 주의하세요.\r\n");
    log("ZIP 파일로 묶는 중…");
    var blob = await zip.generateAsync({ type: "blob", compression: "DEFLATE" }, function(m){ if (m.percent && Math.round(m.percent) % 20 === 0) log("ZIP 파일로 묶는 중… " + Math.round(m.percent) + "%"); });
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "HRM노무관리파트_업무포털_전체_" + stamp + ".zip"; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    logp("admin", "export-all", [opt.manual ? "manual" : "", opt.data ? "data" : "", opt.files ? "files" : "", opt.json ? "json" : ""].filter(Boolean).join(",") + " " + Math.round(blob.size / 1024) + "KB");
    log("완료: " + Math.round(blob.size / 1024 / 1024 * 10) / 10 + "MB 파일을 내려받았습니다.");
  }

  async function renderAdmin(){
    app.innerHTML = shell('<div class="cat-head"><div class="crumb"><a href="#/">홈</a> › 권한 관리</div><h1>권한 관리</h1></div><div class="cat-wrap"><div class="cat-main" id="am"><p class="hint">불러오는 중…</p></div></div>', "권한 관리");
    wireShell();
    var r = await Promise.all([sb.from("portal_access").select("*").order("email"), sb.from("portal_staff").select("*").order("sort")]);
    var users = r[0].data || [], staff = r[1].data || [];
    var groups = permKeys();
    var h = '<div class="banner info" style="margin-top:0">· 로그인 계정은 근로감독 대시보드와 같은 계정을 씁니다. 새 직원은 Supabase Authentication에서 계정(이메일·비밀번호)을 만든 뒤 여기에서 포털 권한을 주세요.<br>· 카테고리 안의 메뉴 권한이 모두 "없음"이면 그 카테고리는 화면에서 완전히 숨겨집니다. 권한: 읽기 &lt; 쓰기(추가) &lt; 편집(수정·삭제) &lt; 관리(문서 추가·삭제).<br>· 포털 권한은 근로감독 대시보드 권한과 별개입니다. 여기서 바꿔도 대시보드에는 영향이 없습니다.</div>' +
      '<section class="panel"><div class="panel-head"><div><h2>포털 사용자 (' + users.length + ')</h2></div><button class="btn primary sm" id="uAdd">+ 사용자 추가</button></div><div class="scrollx"><table class="tbl"><thead><tr><th>이름</th><th>이메일</th><th>팀</th><th>권한 요약</th><th></th></tr></thead><tbody>' +
      users.map(function(u){
        var p = u.perms || {}, pills = LV[p.admin] >= 4 ? '<span class="perm-pill"><b>전체 관리자</b></span>' :
          groups.map(function(g){ return g.keys.filter(function(k){ return LV[p[k[0]]] > 0; }).map(function(k){ return '<span class="perm-pill">' + esc(g.name === "홈" ? k[1] : g.name + "·" + k[1]) + ' ' + LV_LABEL[p[k[0]]] + '</span>'; }).join(""); }).join("");
        return '<tr><td><b>' + esc(u.name || "") + '</b></td><td>' + esc(u.email) + '</td><td>' + esc(u.team || "") + '</td><td>' + (pills || '<span class="hint">권한 없음</span>') + '</td><td><button class="btn sm" data-u="' + esc(u.email) + '">권한 설정</button></td></tr>';
      }).join("") + '</tbody></table></div></section>' +
      '<section class="panel"><div class="panel-head"><div><h2>업무분장 담당자 목록</h2><div class="desc">업무분장표·캘린더에서 고를 수 있는 담당자입니다. 순서대로 색이 정해집니다.</div></div><button class="btn sm" id="sAdd">+ 담당자 추가</button></div>' +
      '<table class="tbl" style="min-width:0"><thead><tr><th>순서</th><th>이름</th><th>팀</th><th>사용</th><th></th></tr></thead><tbody>' +
      staff.map(function(s){ return '<tr><td class="num">' + s.sort + '</td><td>' + chip(s.name) + '</td><td>' + esc(s.team || "") + '</td><td>' + (s.active ? "사용" : "숨김") + '</td><td><button class="btn sm" data-s="' + esc(s.name) + '">수정</button></td></tr>'; }).join("") + '</tbody></table></section>' +
      '<section class="panel"><div class="panel-head"><h2>최근 변경 이력</h2></div><div id="logBox"><p class="hint">불러오는 중…</p></div></section>';
    $("#am").innerHTML = h;
    $("#am").insertAdjacentHTML("afterbegin", '<section class="panel" id="expP"><div class="panel-head"><div><h2>전체 내려받기</h2><div class="desc">포털의 매뉴얼과 쌓인 자료를 ZIP 파일 하나로 내려받습니다. 포털을 쓰지 않게 되거나 백업이 필요할 때 쓰세요. 인사 개인정보가 들어 있으니 보관에 주의하세요.</div></div></div>' +
      '<div class="exp-opts"><label><input type="checkbox" id="exM" checked> <b>매뉴얼</b> — 카테고리별 <b>Word(.docx)</b>, 복사·수정 가능(PDF는 Word에서 다른 이름으로 저장)</label><label><input type="checkbox" id="exD" checked> <b>현황 자료</b> — 카테고리별 Excel(목록별 시트)</label>' +
      '<label><input type="checkbox" id="exF"> <b>첨부파일</b> 원본 — 파일이 많으면 오래 걸리고 용량이 큽니다</label><label><input type="checkbox" id="exJ" checked> <b>원본 데이터(JSON)</b> — 다른 시스템으로 옮기거나 복원할 때</label></div>' +
      '<div style="display:flex;gap:10px;align-items:center;margin-top:10px"><button class="btn primary" id="exGo">⬇ 전체 내려받기 (ZIP)</button><span class="hint" id="exLog" style="font-size:12.5px"></span></div></section>');
    $("#exGo").onclick = async function(){ var b = this, o = { manual: $("#exM").checked, data: $("#exD").checked, files: $("#exF").checked, json: $("#exJ").checked };
      if (!o.manual && !o.data && !o.files && !o.json){ alert("내려받을 항목을 하나 이상 고르세요."); return; }
      b.disabled = true; try { await exportAll(o, function(t){ $("#exLog").textContent = t; }); } catch(e){ $("#exLog").textContent = "실패: " + (e.message || e); alert("내려받지 못했습니다: " + (e.message || e)); } b.disabled = false; };
    $("#uAdd").onclick = function(){ openUser(null, groups); };
    $all("[data-u]").forEach(function(b){ b.onclick = function(){ openUser(users.filter(function(u){ return u.email === b.dataset.u; })[0], groups); }; });
    $("#sAdd").onclick = function(){ openStaff(null, staff); };
    $all("[data-s]").forEach(function(b){ b.onclick = function(){ openStaff(staff.filter(function(s){ return s.name === b.dataset.s; })[0], staff); }; });
    var LOGS = [], logOff = 0, LF = { who: "", area: "", act: "", per: "30", q: "" }, logOpen = {};
    async function moreLog(){ var lg = await sb.from("portal_log").select("*").order("at", { ascending: false }).range(logOff, logOff + 199); var d = lg.data || []; LOGS = LOGS.concat(d.map(logParse)); logOff += d.length; drawLog(d.length === 200); }
    function drawLog(hasMore){
      var box = $("#logBox"); if (!box) return; var nm = {}; users.forEach(function(u){ nm[String(u.email).toLowerCase()] = u.name || u.email; });
      function who(o){ return nm[String(o.l.email || "").toLowerCase()] || o.l.email || ""; }
      var t0 = LF.per ? addDay(todayStr(), -(+LF.per)) : "", q = LF.q.toLowerCase();
      var base = LOGS.filter(function(o){ return !t0 || String(o.l.at).slice(0, 10) >= t0; });
      function pass(o, skip){ return (skip === "who" || !LF.who || who(o) === LF.who) && (skip === "area" || !LF.area || logAreaName(o.l.area) === LF.area) && (skip === "act" || !LF.act || (LOG_ACT[o.l.action] || o.l.action) === LF.act) &&
        (!q || [who(o), logAreaName(o.l.area), o.t, JSON.stringify(o.d || ""), JSON.stringify(o.p || "")].join(" ").toLowerCase().indexOf(q) >= 0); }
      function opts(k, fn){ var c = {}; base.forEach(function(o){ if (pass(o, k)){ var v = fn(o); c[v] = (c[v] || 0) + 1; } }); return '<option value="">전체</option>' + Object.keys(c).sort().map(function(v){ return '<option' + (LF[k] === v ? " selected" : "") + ' value="' + esc(v) + '">' + esc(v) + ' (' + c[v] + ')</option>'; }).join(""); }
      var list = base.filter(function(o){ return pass(o); });
      function det(o){ var h = ""; if (o.d && o.d.length) h += '<ul class="lg-d">' + o.d.map(function(r){ return '<li><b>' + esc(r[0]) + '</b> <s>' + (r[1] ? esc(r[1]) : '<i>(없음)</i>') + '</s> → <span>' + (r[2] ? esc(r[2]) : '<i>(없음)</i>') + '</span></li>'; }).join("") + '</ul>';
        if (o.p) h += '<div class="lg-p"><b>' + esc(o.p.k || "본문") + '</b> 문단 추가 ' + o.p.na + ' · 삭제 ' + o.p.nd + (o.p.add || []).map(function(s){ return '<div class="lg-add">+ ' + esc(s) + '</div>'; }).join("") + (o.p.del || []).map(function(s){ return '<div class="lg-del">− ' + esc(s) + '</div>'; }).join("") + (o.p.na + o.p.nd > (o.p.add || []).length + (o.p.del || []).length ? '<div class="hint">… 일부만 표시</div>' : '') + '</div>';
        return h; }
      box.innerHTML = '<div class="lg-f"><select data-lf="per">' + [["7", "최근 7일"], ["30", "최근 30일"], ["90", "최근 90일"], ["", "불러온 전체"]].map(function(p){ return '<option value="' + p[0] + '"' + (LF.per === p[0] ? " selected" : "") + '>' + p[1] + '</option>'; }).join("") + '</select>' +
        '<label>사람 <select data-lf="who">' + opts("who", who) + '</select></label><label>메뉴 <select data-lf="area">' + opts("area", function(o){ return logAreaName(o.l.area); }) + '</select></label><label>작업 <select data-lf="act">' + opts("act", function(o){ return LOG_ACT[o.l.action] || o.l.action; }) + '</select></label>' +
        '<input type="search" data-lf="q" value="' + esc(LF.q) + '" placeholder="대상·내용 검색"><span class="hint">' + list.length + '건</span></div>' +
        '<div class="tbl-box"><table class="rec compact lg-tbl"><thead><tr><th>일시</th><th>이름</th><th>메뉴</th><th>작업</th><th>대상</th><th>상세</th></tr></thead><tbody>' +
        (list.length ? list.map(function(o){ var n = (o.d ? o.d.length : 0) + (o.p ? 1 : 0), id = o.l.id; return '<tr><td style="white-space:nowrap">' + esc(String(o.l.at).slice(0, 16).replace("T", " ")) + '</td><td>' + esc(who(o)) + '</td><td>' + esc(logAreaName(o.l.area)) + '</td><td>' + esc(LOG_ACT[o.l.action] || o.l.action || "") + '</td><td>' + esc(o.t) + '</td><td>' +
          (n ? '<button type="button" class="btn sm ghost" data-lo="' + id + '">' + (o.d && o.d.length ? "바뀐 칸 " + o.d.length : "본문 변경") + (logOpen[id] ? " ▴" : " ▾") + '</button>' : (o.d ? '<span class="hint">바뀐 내용 없음</span>' : '')) + '</td></tr>' +
          (n && logOpen[id] ? '<tr class="lg-row"><td colspan="6">' + det(o) + '</td></tr>' : ''); }).join("") : '<tr><td colspan="6" class="hint" style="padding:14px">조건에 맞는 기록이 없습니다.</td></tr>') + '</tbody></table></div>' +
        (hasMore ? '<div style="text-align:center;margin-top:8px"><button type="button" class="btn sm" id="lgMore">더 보기 (200건씩)</button></div>' : '') +
        '<p class="hint" style="font-size:12px;margin-top:6px">상세 내역은 ' + esc("2026-11-30") + ' 이후 저장분부터 남습니다. 그 전 기록은 대상만 보입니다.</p>';
      $all("[data-lf]", box).forEach(function(s){ s[s.tagName === "INPUT" ? "onchange" : "onchange"] = function(){ LF[s.dataset.lf] = s.value.trim(); drawLog(hasMore); }; });
      $all("[data-lo]", box).forEach(function(b){ b.onclick = function(){ logOpen[b.dataset.lo] = !logOpen[b.dataset.lo]; drawLog(hasMore); }; });
      if ($("#lgMore")) $("#lgMore").onclick = function(){ this.disabled = true; this.textContent = "불러오는 중…"; moreLog(); };
    }
    moreLog();
  }
  function openUser(u, groups){
    var isNew = !u; u = u || { email: "", name: "", team: "HRM팀", perms: {} };
    var p = u.perms || {}, levels = ["none", "read", "write", "edit", "manage"];
    var m = showModal('<h3>' + (isNew ? "사용자 추가" : esc(u.name || u.email) + " 권한") + '</h3>' +
      '<form id="uf"><div class="perm-grid"><span>이메일</span><input name="email" type="email" value="' + esc(u.email) + '"' + (isNew ? " required" : " readonly") + '>' +
      '<span>이름</span><input name="name" value="' + esc(u.name || "") + '"><span>팀</span><input name="team" value="' + esc(u.team || "") + '">' +
      '<span><b>전체 관리자</b> <small class="hint">(모든 카테고리·권한 관리)</small></span><select name="admin"><option value="none">아니요</option><option value="manage"' + (LV[p.admin] >= 4 ? " selected" : "") + '>예</option></select>' +
      '<span><b>전체 일괄</b> <small class="hint">(아래 모든 메뉴)</small></span><div class="perm-bulk">' + levels.map(function(l){ return '<button type="button" class="btn sm" data-pbulk="' + l + '">' + LV_LABEL[l] + '</button>'; }).join("") + '</div>' +
      groups.map(function(g, gi){ return '<div class="gh">' + esc(g.name) + ' <select class="g-bulk" data-gbulk="' + gi + '"><option value="">이 카테고리 전체…</option>' + levels.map(function(l){ return '<option value="' + l + '">' + LV_LABEL[l] + '</option>'; }).join("") + '</select></div>' + g.keys.map(function(k){ return '<span>' + esc(k[1]) + '</span><select name="k:' + k[0] + '" data-g="' + gi + '" data-init="' + (p[k[0]] || "none") + '">' + levels.map(function(l){ return '<option value="' + l + '"' + ((p[k[0]] || "none") === l ? " selected" : "") + '>' + LV_LABEL[l] + '</option>'; }).join("") + '</select>'; }).join(""); }).join("") +
      '</div><div class="modal-actions" style="margin-top:16px">' + (!isNew ? '<button type="button" class="btn danger" id="uDel" style="margin-right:auto">포털 권한 삭제</button>' : '<span style="margin-right:auto"></span>') + '<span class="hint" id="pbCnt" style="align-self:center"></span><button type="button" class="btn ghost" id="uNo">취소</button><button class="btn primary">저장</button></div></form>', "mid");
    $("#uNo", m).onclick = closeModal;
    function pbMark(){ var n = 0; $all('select[data-init]', m).forEach(function(sl){ var ch = sl.value !== sl.dataset.init; sl.classList.toggle("chg", ch); if (ch) n++; }); $("#pbCnt", m).textContent = n ? "변경 " + n + "개(저장 전)" : ""; }
    $all("[data-pbulk]", m).forEach(function(b){ b.onclick = function(){ $all('select[data-init]', m).forEach(function(sl){ sl.value = b.dataset.pbulk; }); pbMark(); }; });
    $all("[data-gbulk]", m).forEach(function(gs){ gs.onchange = function(){ if (!gs.value) return; $all('select[data-g="' + gs.dataset.gbulk + '"]', m).forEach(function(sl){ sl.value = gs.value; }); gs.value = ""; pbMark(); }; });
    $all('select[data-init]', m).forEach(function(sl){ sl.addEventListener("change", pbMark); });
    if ($("#uDel", m)) $("#uDel", m).onclick = async function(){
      if (u.email === me.email){ alert("내 계정의 권한은 삭제할 수 없습니다."); return; }
      if (!confirm(u.email + " 의 포털 권한을 삭제할까요? (로그인 계정 자체는 지워지지 않습니다)")) return;
      var x = await sb.from("portal_access").delete().eq("email", u.email).select("email");
      if (x.error || !x.data || !x.data.length){ alert("삭제하지 못했습니다: " + errMsg(x)); return; }
      logp("admin", "delete", u.email); closeModal(); renderAdmin();
    };
    $("#uf", m).addEventListener("submit", async function(e){
      e.preventDefault(); var fd = new FormData(e.target), perms = {};
      if (fd.get("admin") === "manage") perms.admin = "manage";
      fd.forEach(function(v, k){ if (k.indexOf("k:") === 0 && v !== "none") perms[k.slice(2)] = v; });
      var email = String(fd.get("email")).trim().toLowerCase();
      if (email === me.email && !perms.admin && LV[(me.perms || {}).admin] >= 4 && !confirm("내 관리자 권한을 해제하면 권한 관리 화면에 다시 들어올 수 없습니다. 계속할까요?")) return;
      var rec = { email: email, name: String(fd.get("name")).trim(), team: String(fd.get("team")).trim(), perms: perms, updated_at: new Date().toISOString() };
      var x = await sb.from("portal_access").upsert(rec).select("email");
      if (x.error || !x.data || !x.data.length){ alert("저장하지 못했습니다: " + errMsg(x)); return; }
      function pv(pp){ var o = {}; if (LV[pp.admin] >= 4) o["전체 관리자"] = "예"; groups.forEach(function(g){ g.keys.forEach(function(k){ if (pp[k[0]] && pp[k[0]] !== "none") o[g.name === "홈" ? k[1] : g.name + "·" + k[1]] = LV_LABEL[pp[k[0]]]; }); }); return o; }
      var pb = pv(p), pa = pv(perms), pl = {}; Object.keys(pb).concat(Object.keys(pa)).forEach(function(k){ pl[k] = k; });
      logChange("admin", isNew ? "add" : "perm", (rec.name ? rec.name + " " : "") + email, pb, pa, { labels: pl });
      if (email === me.email){ me.perms = perms; }
      closeModal(); toast("권한을 저장했습니다."); renderAdmin();
    });
  }
  function openStaff(s, staff){
    var isNew = !s; s = s || { name: "", team: "HRM팀 노무관리파트", sort: staff.length ? Math.max.apply(null, staff.map(function(x){ return x.sort; })) + 1 : 1, active: true };
    var m = showModal('<h3>' + (isNew ? "담당자 추가" : "담당자 수정") + '</h3><form class="f" id="sf"><label>이름<input name="name" value="' + esc(s.name) + '"' + (isNew ? " required" : " readonly") + '></label>' +
      '<label>팀<input name="team" value="' + esc(s.team || "") + '"></label><label>순서<input name="sort" type="number" value="' + s.sort + '"></label>' +
      '<label>사용<select name="active"><option value="1">사용</option><option value="0"' + (s.active ? "" : " selected") + '>숨김</option></select></label>' +
      '<div class="form-actions"><button type="button" class="btn ghost" id="sNo">취소</button><button class="btn primary">저장</button></div></form>', "mid");
    $("#sNo", m).onclick = closeModal;
    $("#sf", m).addEventListener("submit", async function(e){
      e.preventDefault(); var fd = new FormData(e.target);
      var rec = { name: String(fd.get("name")).trim(), team: String(fd.get("team")).trim(), sort: +fd.get("sort") || 0, active: fd.get("active") === "1" };
      var x = await sb.from("portal_staff").upsert(rec).select("name");
      if (x.error || !x.data || !x.data.length){ alert("저장하지 못했습니다: " + errMsg(x)); return; }
      var all = await sb.from("portal_staff").select("*").order("sort"); S.staff = (all.data || []).filter(function(z){ return z.active !== false; });
      closeModal(); renderAdmin();
    });
  }

  /* ---------- start ---------- */
  sb.auth.onAuthStateChange(function(ev){ if (ev === "SIGNED_OUT"){ me = null; renderLogin(); } });
  boot();
})();
