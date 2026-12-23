/** 인물 한 명의 옷차림. 색은 0xRRGGBB 정수로 쓴다. 주인공의 옷 색은 figure.ts의 KITS에 있다. */
export interface Look { jacket: number; vest: number; pants: number; skin: number; head: 'beanie' | 'hair' | 'cap' | 'long'; headColor: number; glove: number; gun: 'pistol' | 'heavy' | 'rifle' | 'smg' | 'shotgun' | 'dmr' | 'carbine'; pack: number }

export const LOOKS: Record<string, Look> = {
  /** 구출할 기술자. 밝은 옷으로 적과 바로 구분된다. */
  vip: { jacket: 0xe8c25a, vest: 0xf0ead8, pants: 0x4a5a78, skin: 0xe8bc9c, head: 'long', headColor: 0x4a2c22, glove: 0xe8bc9c, gun: 'pistol', pack: 0 },
  a: { jacket: 0x7a5a3c, vest: 0x4a3626, pants: 0x4a4e5a, skin: 0xd8a582, head: 'beanie', headColor: 0x9a3a30, glove: 0xd8a582, gun: 'carbine', pack: 0 },
  b: { jacket: 0x59683f, vest: 0x3a3a30, pants: 0x3c3f48, skin: 0xc48e6a, head: 'hair', headColor: 0x2a2420, glove: 0x4a3a2a, gun: 'carbine', pack: 0 },
  c: { jacket: 0x5c6478, vest: 0x2c2f3a, pants: 0x4c463e, skin: 0xe0b494, head: 'cap', headColor: 0xc08a30, glove: 0xe0b494, gun: 'carbine', pack: 0x3a3f4a },
};
