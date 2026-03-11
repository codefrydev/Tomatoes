/**
 * Liquid glass WebGL effect for sticky bars – uses fragment shader from #fragShader.
 * initBarGlass(canvas, textureSource) returns { render(mouseX, mouseY), setTexture(source), resize() }.
 */

const VS_SOURCE = `
  attribute vec2 position;
  void main() {
    gl_Position = vec4(position, 0.0, 1.0);
  }
`;

function getFragShaderSource() {
  const el = document.getElementById('fragShader');
  return el ? el.textContent : '';
}

function createShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error('Shader compile error:', gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function setupTexture(gl, texture, source) {
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

/**
 * @param {HTMLCanvasElement} canvas - The bar's canvas element
 * @param {HTMLImageElement|HTMLCanvasElement} textureSource - Image or canvas to use as iChannel0
 * @returns {{ render(mouseX: number, mouseY: number): void, setTexture(source: HTMLImageElement|HTMLCanvasElement): void, resize(): void }|null}
 */
export function initBarGlass(canvas, textureSource) {
  const gl = canvas.getContext('webgl', { alpha: true });
  if (!gl) return null;

  const fsSource = getFragShaderSource();
  if (!fsSource) {
    console.error('liquidGlass: #fragShader not found');
    return null;
  }

  const vs = createShader(gl, gl.VERTEX_SHADER, VS_SOURCE);
  const fs = createShader(gl, gl.FRAGMENT_SHADER, fsSource);
  if (!vs || !fs) return null;

  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error('Program link error:', gl.getProgramInfoLog(program));
    return null;
  }

  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  const positionLoc = gl.getAttribLocation(program, 'position');
  gl.enableVertexAttribArray(positionLoc);
  gl.vertexAttribPointer(positionLoc, 2, gl.FLOAT, false, 0, 0);

  const uniforms = {
    resolution: gl.getUniformLocation(program, 'iResolution'),
    time: gl.getUniformLocation(program, 'iTime'),
    mouse: gl.getUniformLocation(program, 'iMouse'),
    texture: gl.getUniformLocation(program, 'iChannel0')
  };

  const texture = gl.createTexture();
  let startTime = performance.now();

  function setSize() {
    const parent = canvas.parentElement;
    if (!parent) return;
    const w = parent.clientWidth;
    const h = parent.clientHeight;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  function setTexture(source) {
    if (!source) return;
    if (source instanceof HTMLImageElement && !source.complete) {
      source.onload = () => setTexture(source);
      return;
    }
    setupTexture(gl, texture, source);
  }

  function render(mouseX, mouseY) {
    setSize();
    const w = canvas.width;
    const h = canvas.height;
    if (w <= 0 || h <= 0) return;

    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    const time = (performance.now() - startTime) / 1000;
    gl.uniform3f(uniforms.resolution, w, h, 1);
    gl.uniform1f(uniforms.time, time);
    gl.uniform4f(uniforms.mouse, mouseX, mouseY, 0, 0);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(uniforms.texture, 0);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  setSize();
  setTexture(textureSource);

  return { render, setTexture, resize: setSize };
}
