/* RE:ESG 마음루틴 v3.1.1 · 운영 설정 */
globalThis.ReesgConfig = Object.freeze({
  // 참여자 제출용으로 확인된 Tally URL과 참가자용 안내문을 함께 입력합니다.
  workshopFormUrl: '',
  workshopNotice: '',
  // PRACTICE_SUBMISSION_CONFIG · 실천 요약 제출 전용 Tally 폼.
  // 운영자가 전용 폼을 만들고 활성화를 승인한 뒤에만 enabled를 true로 바꾸고 formUrl·notice를 채웁니다.
  // 기관 문의(rjV205)·제안서 요청(dWlQKN) 주소는 넣어도 열리지 않습니다.
  practiceSubmission: Object.freeze({
    enabled: false,
    formUrl: '',
    notice: '',
  }),
});
