import { createElement, Copy, Volume2, Maximize2 } from 'lucide'

export const emergencyPhrase = ['응급 상황입니다. 지금 115에 전화해 구급차를 불러 주세요.', 'Đây là trường hợp khẩn cấp. Xin hãy gọi 115 để yêu cầu xe cấp cứu ngay.']
const display = document.querySelector('#display')
display.querySelector('button').onclick = () => display.close()
const speech = window.speechSynthesis
let voice
function updateVoice() {
  voice = speech?.getVoices().find(v => /^vi([_-]|$)/i.test(v.lang))
  document.body.classList.toggle('has-voice', Boolean(voice))
  document.querySelector('#voice-state').textContent = voice ? '' : '이 기기에서 베트남어 음성을 찾지 못했습니다. 큰 글씨로 보여줄 수 있습니다.'
}
updateVoice()
speech?.addEventListener('voiceschanged', updateVoice)

function action(icon, title, text) {
  const button = document.createElement('button')
  const label = document.createElement('span')
  label.textContent = text
  button.append(createElement(icon), label)
  button.setAttribute('aria-label', title)
  button.title = title
  return button
}

export function phraseRow([ko, vi]) {
  const row = document.createElement('div')
  row.className = 'phrase'
  const text = document.createElement('div')
  const title = document.createElement('small')
  const sentence = document.createElement('p')
  title.textContent = ko
  sentence.lang = 'vi'
  sentence.textContent = vi
  text.append(title, sentence)
  const copy = action(Copy, ko + ' 베트남어 복사', '복사')
  const label = copy.querySelector('span')
  label.setAttribute('role', 'status')
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(vi)
      label.textContent = '완료'
    } catch {
      if (!sentence.isConnected) return
      window.getSelection().selectAllChildren(sentence)
      label.textContent = '직접 복사'
    }
    setTimeout(() => { label.textContent = '복사' }, 2400)
  }
  const show = action(Maximize2, ko + ' 의료진에게 보여 주기', '큰 글씨')
  show.onclick = () => {
    display.querySelector('[lang=vi]').textContent = vi
    display.querySelector('[lang=ko]').textContent = ko
    display.showModal()
  }
  const listen = action(Volume2, ko + ' 베트남어 음성 재생', '듣기')
  listen.className = 'listen'
  listen.onclick = () => {
    if (!voice) return
    speech.cancel()
    const utterance = new SpeechSynthesisUtterance(vi)
    utterance.lang = voice.lang
    utterance.voice = voice
    utterance.onerror = event => {
      if (!['canceled', 'interrupted'].includes(event.error)) listen.querySelector('span').textContent = '재생 불가'
    }
    speech.speak(utterance)
  }
  const actions = document.createElement('div')
  actions.className = 'actions'
  actions.append(copy, show, listen)
  row.append(text, actions)
  return row
}
