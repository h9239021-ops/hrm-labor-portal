// 자료 뽑기 서버 함수 (Supabase Edge Function: data-query)
//
// 포털 「🔎 자료 뽑기」에서 받은 평소 말투의 질문을 "조회 조건(JSON)"으로 바꿔 돌려줍니다.
//   - AI에 보내는 것: 질문 문장, 오늘 날짜, 포털이 보낸 "자료 목록"(자료 이름·칸 이름·선택지·사업부/팀 이름).
//   - AI에 보내지 않는 것: 직원 이름, 날짜, 기록 내용 등 실제 데이터. 실제 조회는 포털 화면 안에서,
//     로그인한 사람의 권한대로 합니다.
//   - 로그인한 포털 사용자만 부를 수 있습니다(Supabase 로그인 토큰 확인).
//
// 필요한 비밀값: ANTHROPIC_API_KEY (FAQ 챗봇과 같은 키를 그대로 씁니다)
// 올리기: supabase functions deploy data-query

import Anthropic from "npm:@anthropic-ai/sdk";
import { createClient } from "npm:@supabase/supabase-js@2";

/* ---------- 설정 ---------- */
const MODEL = "claude-opus-5-5";
const MAX_QUESTION_CHARS = 500;
const MAX_CATALOG_CHARS = 60_000;
const RATE_PER_MINUTE = 10;   // 사용자당 분당 질문 수
const RATE_PER_DAY = 200;     // 사용자당 하루 질문 수
const OPS = ["eq", "in", "not_in", "contains", "gte", "lte", "empty", "not_empty"];
const PERIOD_MODES = ["none", "overlap", "active_on", "start_in", "end_in"];

const anthropic = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY") });
// 로그인 확인용 키: 예전 이름(SUPABASE_ANON_KEY)이 없으면 새 형식 키(SUPABASE_PUBLISHABLE_KEYS / SUPABASE_SECRET_KEYS)를 씁니다.
function authKey(): string {
  const legacy = Deno.env.get("SUPABASE_ANON_KEY");
  if (legacy) return legacy;
  for (const name of ["SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_SECRET_KEYS"]) {
    try {
      const m = JSON.parse(Deno.env.get(name) || "{}");
      const k = m.default || Object.values(m)[0];
      if (k) return String(k);
    } catch { /* 무시 */ }
  }
  const one = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || Deno.env.get("SUPABASE_SECRET_KEY") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (one) return one;
  console.error("Supabase 키를 찾지 못했습니다 (SUPABASE_ANON_KEY / SUPABASE_PUBLISHABLE_KEYS).");
  return "";
}
const auth = createClient(Deno.env.get("SUPABASE_URL")!, authKey(), {
  auth: { persistSession: false },
});

const SYSTEM = `당신은 HR 노무관리 업무포털의 "자료 뽑기" 도우미입니다.
담당자가 평소 말투로 한 질문을, 포털이 화면에서 실행할 조회 조건(JSON)으로 바꿉니다.
실제 데이터는 볼 수 없고, 아래 <catalog>에 있는 자료와 칸만 쓸 수 있습니다.

규칙
- queries: 질문에 필요한 자료(source)마다 하나씩 만듭니다. 서로 다른 자료에 걸친 질문(예: 출산전후휴가는 휴가 현황, 육아휴직은 휴직 현황)은 queries를 여러 개 만듭니다. 결과는 한 표로 합쳐집니다.
- filters: field는 그 자료의 칸 key만 씁니다. 선택지가 있는 칸은 values에 선택지 글자를 그대로 씁니다(예: "육아휴직" 종류 전체를 원하면 단기 육아휴직·임신 중 육아휴직 등 관련 선택지를 함께 in으로).
  - eq/in/not_in: 값이 같은지. contains: 글자가 들어 있는지(이름·팀·내용 검색). gte/lte: 날짜·숫자 비교(날짜는 YYYY-MM-DD). empty/not_empty: values는 빈 배열.
  - 사업부·팀 이름은 catalog의 values 목록에서 가장 가까운 것을 고릅니다. 목록에 없으면 contains로 씁니다.
- period: 자료에 기간(시작·종료)이 있을 때 씁니다. 날짜는 YYYY-MM-DD.
  - overlap: from~to 기간과 조금이라도 겹치는 기록(예: "1월부터 11월까지 육아휴직 포함자").
  - active_on: from 날짜에 진행 중인 기록(예: "11월 30일 기준 휴직자"). to는 from과 같게.
  - start_in / end_in: 시작일(또는 종료일)이 from~to 안에 있는 기록(예: "올해 시작한", "이번 달 복직 예정").
  - none: 기간 조건 없음. from·to는 빈 문자열.
  - "올해", "3분기", "지난달" 같은 말은 사용자 메시지의 오늘 날짜로 계산합니다. 분기: 1Q=1~3월, 2Q=4~6월, 3Q=7~9월, 4Q=10~12월.
- columns: 표에 보여 줄 칸 key(모든 query 자료에 공통이거나 의미 있는 칸). 빈 배열이면 포털 기본 열을 씁니다.
- group_by / sum: "사람별 합계", "사업부별 인원"처럼 묶어야 할 때만 씁니다. 묶으면 건수 열이 자동으로 붙습니다. 아니면 빈 배열.
  - 예: "3분기 의무근로시간 미달자 명단" → 근태 월별 결과에서 구분=의무 근로시간 미달, 기간 3분기, group_by [name, dept], sum [short_h].
- sort: 정렬할 칸 key와 방향. 필요 없으면 field를 빈 문자열로.
- title: 결과 표 제목(짧게, 예: "2026-11-30 기준 휴직자 현황").
- message: 어떻게 해석했는지 한두 문장. 가정한 것이 있으면 적습니다.
- 질문이 포털 자료로 답할 수 없는 것(catalog에 없는 자료, 데이터 수정·삭제 요청, 자료와 무관한 질문)이면 understood=false, queries는 빈 배열, message에 이유와 가능한 대안을 씁니다.`;

/* ---------- 유틸 ---------- */
function cors(origin: string | null) {
  return {
    "Access-Control-Allow-Origin": origin || "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
function json(body: unknown, status: number, h: Record<string, string>) {
  return new Response(JSON.stringify(body), { status, headers: { ...h, "Content-Type": "application/json; charset=utf-8" } });
}
const hits = new Map<string, number[]>();
function limited(key: string) {
  const now = Date.now(), arr = (hits.get(key) || []).filter((t) => now - t < 86_400_000);
  const lastMin = arr.filter((t) => now - t < 60_000).length;
  if (lastMin >= RATE_PER_MINUTE || arr.length >= RATE_PER_DAY) { hits.set(key, arr); return true; }
  arr.push(now); hits.set(key, arr); return false;
}

type CatField = { key: string; label: string; type?: string; values?: string[] };
type CatSource = { id: string; title: string; note?: string; period?: string; fields: CatField[] };

function cleanCatalog(raw: unknown): CatSource[] {
  if (!Array.isArray(raw)) return [];
  const s = (v: unknown, n: number) => String(v ?? "").slice(0, n);
  return raw.slice(0, 40).map((src: any) => ({
    id: s(src?.id, 40).replace(/[^a-z0-9_]/gi, ""),
    title: s(src?.title, 60),
    note: s(src?.note, 300),
    period: s(src?.period, 80),
    fields: (Array.isArray(src?.fields) ? src.fields : []).slice(0, 60).map((f: any) => ({
      key: s(f?.key, 40).replace(/[^a-z0-9_]/gi, ""),
      label: s(f?.label, 60),
      type: s(f?.type, 20),
      values: Array.isArray(f?.values) ? f.values.slice(0, 80).map((v: unknown) => s(v, 60)) : [],
    })).filter((f: CatField) => f.key),
  })).filter((x) => x.id && x.fields.length);
}
function catalogText(cat: CatSource[]) {
  return cat.map((src) =>
    `<source id="${src.id}" title="${src.title}"${src.period ? ` period="${src.period}"` : ""}>\n` +
    (src.note ? `설명: ${src.note}\n` : "") +
    src.fields.map((f) => `- ${f.key} (${f.label}${f.type ? ", " + f.type : ""})` + (f.values && f.values.length ? `: ${f.values.join(" | ")}` : "")).join("\n") +
    `\n</source>`
  ).join("\n");
}

function specSchema(sourceIds: string[]) {
  const str = { type: "string" };
  const strArr = { type: "array", items: str };
  return {
    type: "object",
    additionalProperties: false,
    required: ["understood", "message", "title", "queries", "columns", "group_by", "sum", "sort"],
    properties: {
      understood: { type: "boolean" },
      message: str,
      title: str,
      queries: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["source", "filters", "period"],
          properties: {
            source: { type: "string", enum: sourceIds },
            filters: {
              type: "array",
              items: {
                type: "object",
                additionalProperties: false,
                required: ["field", "op", "values"],
                properties: { field: str, op: { type: "string", enum: OPS }, values: strArr },
              },
            },
            period: {
              type: "object",
              additionalProperties: false,
              required: ["mode", "from", "to"],
              properties: { mode: { type: "string", enum: PERIOD_MODES }, from: str, to: str },
            },
          },
        },
      },
      columns: strArr,
      group_by: strArr,
      sum: strArr,
      sort: {
        type: "object",
        additionalProperties: false,
        required: ["field", "dir"],
        properties: { field: str, dir: { type: "string", enum: ["asc", "desc"] } },
      },
    },
  };
}

/* ---------- 요청 처리 ---------- */
Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  const h = cors(origin);
  if (req.method === "OPTIONS") return new Response("ok", { headers: h });
  if (req.method !== "POST") return json({ error: "POST only" }, 405, h);

  // 로그인한 포털 사용자만
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: u, error: ue } = token ? await auth.auth.getUser(token) : { data: null, error: true };
  if (ue || !u?.user) return json({ error: "로그인이 필요합니다." }, 401, h);
  if (limited(u.user.id)) return json({ error: "질문이 너무 많습니다. 잠시 후 다시 시도해 주세요." }, 429, h);

  let body: { question?: string; today?: string; catalog?: unknown };
  try { body = await req.json(); } catch { return json({ error: "잘못된 요청입니다." }, 400, h); }
  const question = String(body.question || "").trim().slice(0, MAX_QUESTION_CHARS);
  if (!question) return json({ error: "질문을 입력해 주세요." }, 400, h);
  const today = /^\d{4}-\d{2}-\d{2}$/.test(String(body.today)) ? String(body.today) : new Date().toISOString().slice(0, 10);
  const catalog = cleanCatalog(body.catalog);
  if (!catalog.length) return json({ error: "조회할 수 있는 자료가 없습니다(메뉴 읽기 권한 확인)." }, 400, h);
  const catText = catalogText(catalog);
  if (catText.length > MAX_CATALOG_CHARS) return json({ error: "자료 목록이 너무 큽니다." }, 400, h);

  try {
    // deno-lint-ignore no-explicit-any
    const res: any = await anthropic.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema: specSchema(catalog.map((c) => c.id)) } },
      // 고정 규칙 → 자료 목록(캐시) 순서. 날짜·질문은 메시지에 두어 캐시가 유지되게 합니다.
      system: [
        { type: "text", text: SYSTEM },
        { type: "text", text: `<catalog>\n${catText}\n</catalog>`, cache_control: { type: "ephemeral" } },
      ],
      messages: [{ role: "user", content: `오늘 날짜: ${today}\n질문: ${question}` }],
    // deno-lint-ignore no-explicit-any
    } as any);

    if (res.stop_reason === "refusal") return json({ error: "이 질문은 처리할 수 없습니다. 표현을 바꿔 다시 시도해 주세요." }, 200, h);
    if (res.stop_reason === "max_tokens") return json({ error: "질문이 너무 복잡합니다. 나눠서 질문해 주세요." }, 200, h);
    // deno-lint-ignore no-explicit-any
    const text = (res.content || []).filter((b: any) => b.type === "text").map((b: any) => b.text).join("");
    let spec;
    try { spec = JSON.parse(text); } catch { return json({ error: "조건을 만들지 못했습니다. 다시 시도해 주세요." }, 200, h); }
    return json({ spec, usage: { input: res.usage?.input_tokens, cached: res.usage?.cache_read_input_tokens, output: res.usage?.output_tokens } }, 200, h);
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return json({ error: "AI 사용량이 많습니다. 잠시 후 다시 시도해 주세요." }, 429, h);
    if (e instanceof Anthropic.AuthenticationError) { console.error("ANTHROPIC_API_KEY 확인 필요"); return json({ error: "AI 키 설정을 확인해 주세요(관리자)." }, 500, h); }
    if (e instanceof Anthropic.APIError) { console.error("Anthropic API", e.status, e.message); return json({ error: "AI 호출에 실패했습니다." }, 502, h); }
    console.error(e);
    return json({ error: "서버 오류가 났습니다." }, 500, h);
  }
});
