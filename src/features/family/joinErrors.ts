export class FamilyJoinError extends Error {}
export const JOIN_ERROR_TH: Record<string, string> = {
  missing: 'ไม่พบโค้ดนี้', expired: 'โค้ดหมดอายุแล้ว', full: 'เข้าบ้านไม่ได้ บ้านอาจมีสมาชิกครบ 8 คนแล้ว หรือโค้ดถูกยกเลิก', already: 'คุณอยู่ในบ้านนี้แล้ว', ended: 'บ้านนี้ปิดไปแล้ว',
};
