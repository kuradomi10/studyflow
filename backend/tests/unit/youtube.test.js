import { describe, it, expect } from 'vitest';
import { idDoYoutube } from '../../src/utils/cursos.js';

describe('idDoYoutube', () => {
  it('aceita os formatos comuns de link', () => {
    const id = 'dQw4w9WgXcQ';
    for (const link of [
      `https://www.youtube.com/watch?v=${id}`,
      `https://youtube.com/watch?v=${id}&t=42s`,
      `https://m.youtube.com/watch?v=${id}`,
      `https://youtu.be/${id}`,
      `https://youtu.be/${id}?si=abc`,
      `https://www.youtube.com/embed/${id}`,
      `https://www.youtube.com/shorts/${id}`,
      `  https://www.youtube-nocookie.com/embed/${id}  `,
    ]) {
      expect(idDoYoutube(link), link).toBe(id);
    }
  });

  it('recusa links de outros sites ou mal formados', () => {
    for (const link of [
      'https://vimeo.com/123456',
      'https://youtube.com.golpe.com/watch?v=dQw4w9WgXcQ',
      'javascript:alert(1)',
      'https://www.youtube.com/watch?v=curto',
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ"><script>',
      'https://www.youtube.com/',
      'não é link',
      42,
      null,
    ]) {
      expect(idDoYoutube(link), String(link)).toBeNull();
    }
  });
});
