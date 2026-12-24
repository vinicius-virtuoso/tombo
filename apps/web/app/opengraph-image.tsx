import { ImageResponse } from 'next/og';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'tombo: A biblioteca saiu do caderno';

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 80, background: '#fdfdfb', color: '#1c2b6b' }}>
        <div style={{ display: 'flex', fontSize: 40, color: '#b9222a' }}>tombo</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          <div style={{ display: 'flex', fontSize: 68, lineHeight: 1.15 }}>A biblioteca saiu do caderno</div>
          <div style={{ display: 'flex', fontSize: 32, lineHeight: 1.4 }}>Empréstimos, fila de espera e prazos da biblioteca escolar.</div>
        </div>
        <div style={{ display: 'flex', fontSize: 30 }}>Projeto de Vinicius Virtuoso · viniciusvirtuoso.com</div>
      </div>
    ),
    size,
  );
}
