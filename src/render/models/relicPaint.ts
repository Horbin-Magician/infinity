import * as THREE from 'three';

// The paper is drawn flat in polar UVs before the folds are raised. Ink and
// blossoms therefore bend with the paper on both sides, including the valleys.
function paintedPaper(w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  paint(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function plumPaper() {
  return paintedPaper(512, 192, c => {
    const wash = c.createLinearGradient(0, 0, 0, 192);
    wash.addColorStop(0, '#3895a7');
    wash.addColorStop(.51, '#93e1df');
    wash.addColorStop(1, '#f2f8e7');
    c.fillStyle = wash;
    c.fillRect(0, 0, 512, 192);
    // A row of fractured ridges under the edge of the fan.
    for (let i = 0; i < 24; i++) {
      const x = i * 512 / 24;
      c.fillStyle = i % 2 ? '#1f647740' : '#ffffff80';
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x + 23, 0);
      c.lineTo(x - 12 * Math.cos(i * 3.2), i % 3 ? 61 + 36 * Math.cos(i * 1.9) : 136);
      c.fill();
    }
    for (const [y, h, color] of [[0, 8, '#183f4a'], [8, 4, '#ffd896'], [177, 6, '#377079'],
      [183, 4, '#f3c982'], [187, 5, '#233442']] as const) {
      c.fillStyle = color;
      c.fillRect(0, y, 512, h);
    }
    const branch = (width: number, ...points: number[]) => {
      c.beginPath();
      c.lineJoin = c.lineCap = 'round';
      c.moveTo(points[0]!, points[1]!);
      for (let i = 2; i < points.length; i += 2) c.lineTo(points[i]!, points[i + 1]!);
      c.strokeStyle = '#132a35';
      c.lineWidth = width;
      c.stroke();
    };
    branch(10, 0, 170, 49, 115, 93, 130, 151, 89, 210, 74);
    branch(5, 157, 87, 250, 62, 269, 44, 353, 35, 373, 20);
    branch(4, 53, 115, 79, 78, 91, 34, 116, 18);
    branch(4, 110, 120, 187, 125, 219, 112, 259, 135);
    branch(3, 152, 89, 162, 61, 157, 42, 186, 24);
    branch(3, 247, 62, 282, 85, 326, 77, 354, 93);
    branch(3, 80, 76, 57, 60, 30, 55);
    branch(2, 242, 125, 275, 116, 298, 122);
    for (const [x, y, size] of [[44, 125, 13], [71, 81, 14], [92, 47, 10], [130, 108, 15],
      [158, 62, 10], [182, 122, 9], [196, 77, 14], [241, 61, 10], [258, 132, 9],
      [303, 43, 12], [327, 82, 9], [362, 28, 7], [388, 78, 4], [421, 49, 5]] as const) {
      c.save();
      c.translate(x, y);
      c.rotate(x);
      for (let i = 0; i < 5; i++) {
        c.rotate(2 * Math.PI / 5);
        c.fillStyle = i % 2 ? '#fff8ee' : '#ffe4dd';
        c.beginPath();
        c.ellipse(0, size * .66, size * .52, size * .7, .15, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = '#c55542';
      c.beginPath();
      c.arc(0, 0, size * .3, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
  });
}

export function horsePaper() {
  return paintedPaper(512, 256, c => {
    const silk = c.createLinearGradient(0, 0, 0, 256);
    silk.addColorStop(0, '#620c16');
    silk.addColorStop(.48, '#dc3726');
    silk.addColorStop(1, '#74111a');
    c.fillStyle = silk;
    c.fillRect(0, 0, 512, 256);
    for (let i = 0; i <= 16; i++) {
      c.fillStyle = '#53081750';
      c.fillRect(i * 32, 0, 2, 256);
    }
    for (const y of [37, 44, 211, 218]) {
      c.fillStyle = '#ffc762';
      c.fillRect(0, y, 512, 3);
    }
    for (let i = 0; i < 2; i++) {
      c.save();
      c.translate(i * 256 + 128, 128);
      c.rotate((i ? -1 : 1) * Math.PI / 2);
      c.scale(.91, .79);
      c.translate(-128, -128);
      c.fillStyle = '#ffe095';
      // Running horse, loose mane and raised hooves on each panel.
      c.fill(new Path2D('M72 131 Q82 104 111 117 Q148 133 158 94 L175 71 L175 60 L184 68 ' +
        'L195 59 L194 73 L218 95 L214 104 L207 106 L188 95 L181 112 L174 125 L208 120 ' +
        'L222 146 L215 160 L208 156 L211 144 L201 134 L173 142 L190 151 L189 169 L175 180 ' +
        'L168 176 L181 162 L178 156 L158 142 Q144 155 112 145 L92 151 L66 185 L46 186 ' +
        'L45 179 L59 178 L73 154 L54 157 L31 178 L19 177 L19 170 L31 166 L49 147 L70 143 Z'));
      c.fill(new Path2D('M178 73 Q145 58 115 96 Q134 81 151 83 Q131 85 127 109 Q139 97 154 97 ' +
        'L146 112 L161 103 Z M89 120 Q69 103 53 123 Q41 140 17 127 Q29 150 56 133 ' +
        'L42 146 Q59 144 70 131 L86 128 Z'));
      c.strokeStyle = '#ffc072';
      c.lineWidth = 5;
      for (const x of [14, 113, 207]) {
        c.beginPath();
        c.moveTo(x - 12, 202);
        c.bezierCurveTo(x, 202, x + 2, 188, x + 21, 191);
        c.bezierCurveTo(x + 29, 174, x + 44, 197, x + 28, 196);
        c.stroke();
      }
      c.restore();
    }
  });
}

export function panInscription() {
  return paintedPaper(384, 384, c => {
    const iron = c.createRadialGradient(192, 156, 23, 192, 192, 192);
    iron.addColorStop(0, '#303347');
    iron.addColorStop(1, '#121522');
    c.fillStyle = iron;
    c.fillRect(0, 0, 384, 384);
    c.strokeStyle = '#bc873a';
    for (const r of [165, 172]) {
      c.beginPath();
      c.arc(192, 192, r, 0, 2 * Math.PI);
      c.lineWidth = r === 165 ? 2 : 4;
      c.stroke();
    }
    c.translate(192, 192);
    c.rotate(.2);
    c.fillStyle = '#f7c36b';
    c.font = 'bold 87px STKaiti, KaiTi, "Songti SC", serif';
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    for (const [x, y, glyph] of [[51, -57, '这'], [51, 33, '锅'], [-48, -82, '我'],
      [-48, 0, '不'], [-48, 83, '背']] as const) c.fillText(glyph, x, y);
    c.fillStyle = '#c54228';
    c.fillRect(34, 77, 34, 34);
    c.fillStyle = '#ffdf97';
    c.font = 'bold 28px STKaiti, KaiTi, serif';
    c.fillText('因', 51, 95);
  });
}
