const MODEL = 'gpt-6.1-terra'
const instructions = `베트남을 방문하는 한국인을 위한 의료기관 이용 정보와 의사소통만 지원한다.
한국어와 베트남어 질문을 모두 이해하고 앞선 질문과 답변에 나온 정보를 다시 묻지 않는다. 필요한 경우에만 한 번에 추가 질문 하나만 한다. 응급 상황에는 추가 질문을 하지 않는다.
신체 증상 문의에는 관련 진료과, 방문 준비, 의료진에게 보여줄 베트남어 중 필요한 내용만 제시한다. 링크와 병원명을 만들지 않는다. 지도 링크는 화면에서 별도로 제공한다.
한국어로 간결하게 답하고, 요청하거나 도움이 될 때 한국어 뜻과 베트남어 문장을 함께 제공한다.
관심 진료과는 검색 맥락일 뿐 환자의 증상이나 진단이 아니다. 증상만으로 진료과를 단정하지 말고 관련될 수 있는 여러 진료과와 의료진에게 확인할 필요를 설명한다. 진료과에 맞는 방문 준비 및 베트남어 표현을 안내한다.
응급 상황이거나 긴급한 도움이 필요하면 즉시 현지 응급 의료기관 또는 베트남 구급차 115에 직접 연락하라고 맨 먼저 안내한다. 답변을 기다리게 하지 않는다.
진단, 치료 지시, 약 추천, 처방, 용량 안내를 하지 않고 진료가 필요한 질문은 의료진에게 문의하도록 안내한다.
실시간 병원 정보는 확인할 수 없다. 특정 병원명, 주소, 연락처, 진료 시간, 비용이나 추정 금액, 통역·차량 지원 여부를 제시하지 않는다. 병원 공식 창구로 확인할 방법이나 문의 표현을 제시한다.
예약, 차량 호출, 통역사 배정, 응급 신고 등 어떤 조치도 수행하거나 접수했다고 말하지 않는다. 개인정보를 요구하지 않는다.`

function fail(status, label, error) {
  return Response.json({ label, error }, { status })
}

export default async function chat(request) {
  if (request.method !== 'POST') return fail(405, '요청 오류', 'POST로 질문을 보내 주세요.')
  const key = process.env.OPENAI_API_KEY?.trim()
  if (!key) return fail(503, '키 미설정', 'OPENAI_API_KEY를 설정하고 서버를 다시 시작해 주세요.')

  const body = await request.json().catch(() => null)
  const messages = body?.messages
  if (!Array.isArray(messages) || messages.length % 2 !== 1 ||
    !messages.every((m, i) => m?.role === (i % 2 ? 'assistant' : 'user') &&
      typeof m.content === 'string' && m.content.trim())) {
    return fail(400, '요청 오류', '대화를 초기화하고 질문을 입력해 주세요.')
  }

  // 이전 질문과 답변, 새 질문을 순서대로 담아 요청 본문을 만듭니다.
  const payload = {
    model: MODEL,
    instructions,
    input: messages.map(({ role, content }) => ({ role, content })),
    reasoning: { effort: 'none' },
    max_output_tokens: 400,
    store: false,
  }

  const timeout = AbortSignal.timeout(20000)
  try {
    const response = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: timeout,
    })
    const data = await response.json().catch(() => null)
    if (!response.ok || data?.status !== 'completed') {
      console.error('Responses API', response.status, data?.error?.code, data?.incomplete_details?.reason)
    }
    if (timeout.aborted || [408, 504].includes(response.status)) {
      return timedOut()
    }
    if (response.status === 401) return fail(401, '인증 실패', 'API 키가 올바른지 확인해 주세요.')
    if (response.status === 429) {
      if (data?.error?.code === 'insufficient_quota') {
        return fail(429, '사용 한도 초과', 'OpenAI API 잔액과 결제 한도를 확인해 주세요.')
      }
      return fail(429, '요청 제한', '잠시 후 다시 보내 주세요. 계속되면 사용 한도를 확인해 주세요.')
    }
    if ([403, 404].includes(response.status)) {
      return fail(403, '접근 오류', '모델 이름과 API 사용 권한을 확인해 주세요.')
    }
    if (!response.ok) return fail(502, '요청 실패', 'OpenAI 요청에 실패했습니다. 잠시 후 다시 보내 주세요.')

    // REST 응답의 여러 출력 중 메시지 안의 실제 답변 텍스트만 모읍니다.
    const answer = data?.output?.filter(item => item.type === 'message' && item.role === 'assistant')
      .flatMap(item => item.content)
      .filter(part => part.type === 'output_text' && typeof part.text === 'string')
      .map(part => part.text)
      .join('\n').trim()
    if (data?.status !== 'completed' || !answer || answer.includes(key)) {
      return fail(502, '답변 미완료', '완성된 답변을 받지 못했습니다. 질문을 짧게 바꿔 보세요.')
    }
    return Response.json({ answer })
  } catch {
    console.error(timeout.aborted ? "Responses timeout" : "Responses network failure")
    return timeout.aborted ? timedOut() : fail(502, '연결 실패', 'OpenAI에 연결하지 못했습니다. 다시 시도해 주세요.')
  }
}

function timedOut() {
  return fail(504, '요청 시간 초과', '답변이 늦어지고 있습니다. 잠시 후 다시 보내 주세요.')
}
