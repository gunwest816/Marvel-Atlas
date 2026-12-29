import type { Projected, SceneState } from '../scene/contracts'
import { code, index, looks, titleForTeam, worlds } from '../atlas'
import { mobile } from '../scene/layout'
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(x, a))
type Area = { x: number; y: number; w: number; h: number }
function overlaps(a: Area, b: Area, pad = 5) {
  return a.x < b.x + b.w + pad && a.x + a.w + pad > b.x && a.y < b.y + b.h + pad && a.y + a.h + pad > b.y
}
const head = ['616', '2149', '928', '1610', '199999']
const angle: Record<string, number> = {
  '616': 0.73,
  '2149': 0.98,
  '928': 1.094,
  '1610': -0.4,
  '199999': 0.54,
}
const other = [0.53, -0.57, 1.45, -1.37, 2.59, -2.48, 0.12, 3.05]
const NS = 'http://www.w3.org/2000/svg'
const px = (x: number) => Math.round(x) + 'px'
function labelNode(id: string, go: (id: string) => void) {
  const wrap = document.createElement('div'),
    tag = document.createElement('button')
  wrap.className = 'pin'
  wrap.style.setProperty('--planet', looks[id]?.tint || '#79bfff')
  wrap.dataset.world = id
  tag.type = 'button'
  tag.tabIndex = -1
  tag.className = 'pin-label'
  tag.setAttribute('aria-label', code(id) + ' ' + index[id].title)
  const top = document.createElement('b'),
    sub = document.createElement('span'),
    meta = document.createElement('small')
  top.textContent = code(id).toUpperCase()
  sub.textContent = index[id].short
  meta.textContent = titleForTeam(id)
  tag.append(top, sub, meta)
  const line = document.createElementNS(NS, 'svg')
  line.setAttribute('class', 'pointer-line')
  line.setAttribute('overflow', 'visible')
  const path = document.createElementNS(NS, 'path')
  const dot = document.createElementNS(NS, 'circle')
  const pulse = document.createElementNS(NS, 'circle')
  dot.setAttribute('r', '2.55')
  pulse.setAttribute('r', '5.4')
  line.append(path, pulse, dot)
  const rim = document.createElement('span')
  rim.className = 'hover-orbit'
  rim.innerHTML = '<i></i><i></i><i></i><i></i>'
  wrap.append(line, tag, rim)
  tag.addEventListener('click', () => go(id))
  return { wrap, tag, path, dot, pulse, rim, sub }
}
/** Projected anchors stay on sphere limbs. Reserve labels in priority order. */
export class Labels {
  private items = new Map<string, ReturnType<typeof labelNode>>()
  private hoverId: string | null = null
  private labelHover: string | null = null
  private signature = ''
  private connector: SVGSVGElement
  private focused: string | null = null
  constructor(
    private layer: HTMLElement,
    private go: (id: string) => void,
  ) {
    this.connector = document.createElementNS(NS, 'svg')
    this.connector.setAttribute('class', 'bridge')
    this.connector.innerHTML = '<path/><circle r="3"/><circle r="8"/>'
    layer.append(this.connector)
    for (const w of worlds) {
      const node = labelNode(w.id, this.go)
      this.items.set(w.id, node)
      this.layer.append(node.wrap)
      node.tag.addEventListener('focus', () => {
        if (node.tag.matches(':focus-visible')) {
          this.focused = w.id
          this.signature = ''
        }
      })
      node.tag.addEventListener('blur', () => {
        this.focused = null
        this.signature = ''
      })
      node.tag.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'mouse') {
          this.labelHover = w.id
          this.signature = ''
        }
      })
      node.tag.addEventListener('pointerleave', () => {
        this.labelHover = null
        this.signature = ''
      })
    }
  }
  hover(id: string | null) {
    this.hoverId = id
  }
  update(pts: Projected[], progress: number, s: SceneState) {
    const w = innerWidth,
      h = innerHeight,
      small = mobile(w, h)
    const detail = s.mode === 'detail',
      otherMode = detail || s.mode === 'compare'
    if (otherMode || s.pauseControls) {
      this.labelHover = null
      this.focused = null
    }
    const hovered = this.labelHover || this.focused || this.hoverId
    const filter = !!s.matches,
      limit = small ? 4 : w < 970 ? 4 : 6
    let signature = [
      s.mode,
      s.anchor,
      s.pauseControls,
      s.settings.labels,
      s.immersive,
      s.target,
      hovered,
      s.matches?.join('-'),
      w,
      h,
      Math.min(10, Math.floor(10 * progress)),
      ...pts.map((p) => (p.visible ? Math.round(p.x) + '/' + Math.round(p.y) + '/' + Math.round(p.r) : 0)),
    ].join(' ')
    if (signature === this.signature) return
    this.signature = signature
    const chosen = pts.find((t) => t.id === s.target)
    const bridge = detail && chosen && progress >= 0.72 && !s.immersive && !small
    this.connector.style.display = bridge ? 'block' : 'none'
    if (bridge && chosen) {
      const end = document.querySelector('.sheet')?.getBoundingClientRect().left || w * 0.59
      const x = chosen.x + chosen.r * 0.81,
        y = chosen.y - chosen.r * 0.259
      this.connector
        .querySelector('path')!
        .setAttribute(
          'd',
          'M' +
            x +
            ' ' +
            y +
            ' h' +
            Math.max(12, (end - x) * 0.57) +
            ' L' +
            (end - 25) +
            ' ' +
            (y - 20) +
            ' H' +
            end,
        )
      this.connector.querySelectorAll('circle').forEach((el) => {
        el.setAttribute('cx', String(x))
        el.setAttribute('cy', String(y))
      })
    }
    const areas: Area[] = [],
      used = new Set<string>()
    const candidates = pts.filter(
      (p) => !otherMode && p.visible && p.x > -p.r * 0.44 && p.x < w + p.r * 0.44 && p.y > 0 && p.y < h,
    )
    candidates.sort(
      (a, b) =>
        Number(b.id === hovered) - Number(a.id === hovered) ||
        Number(b.id === s.anchor) - Number(a.id === s.anchor) ||
        b.r - a.r,
    )
    let count = 0
    for (const p of candidates) {
      const node = this.items.get(p.id)!
      const main = p.id === hovered,
        pinned = p.id === s.anchor
      const stable = main && p.id === this.labelHover && !node.wrap.hidden && !!node.tag.style.width
      const match = filter && s.matches!.includes(p.id)
      const base = s.settings.labels && !filter && (head.includes(p.id) || p.r > h * 0.104)
      const show = main || match || base
      const important = p.id === '616' && !main && p.r > h * 0.096
      if (!show) continue
      const visible = main || (match && count < limit) || (base && count < limit && p.r > (small ? 18 : 28))
      node.wrap.className =
        'pin' +
        (main ? ' hot' : '') +
        (match ? ' match' : '') +
        (important ? ' prime' : '') +
        (pinned ? ' anchored' : '')
      node.wrap.style.transform = 'translate3d(' + px(p.x) + ',' + px(p.y) + ',0)'
      node.rim.style.width = px(p.r * 2 + clamp(p.r * 0.153, 8, 29))
      if (!visible && !match) continue
      used.add(p.id)
      if (!visible) {
        node.wrap.classList.add('ring-only')
        continue
      }
      const hw = stable
        ? parseFloat(node.tag.style.width)
        : small
          ? main
            ? 152
            : 105
          : main
            ? 200
            : important
              ? 164
              : 143
      const hh = small ? (main ? 65 : p.id === '199999' ? 46 : 34) : main ? 70 : important ? 53 : 43
      if (stable) {
        const bounds = node.tag.getBoundingClientRect()
        node.sub.textContent = index[p.id].title
        areas.push({ x: bounds.left, y: bounds.top, w: hw, h: Math.max(bounds.height, hh) })
        count++
        continue
      }
      let win: Area | null = null,
        bx = 0,
        by = 0,
        endX = 0,
        endY = 0
      const prefer = angle[p.id] ?? 0.78
      const choices = small ? [prefer, 1.48, -1.44, 0.58, 2.52, -0.66, -2.6] : [prefer, ...other]
      let best = Infinity
      for (const [j, a] of choices.entries()) {
        const cx = Math.cos(a),
          cy = Math.sin(a),
          inv = cx < 0
        const end = p.r + (small ? 13 : clamp(p.r * 0.228, 13, 50))
        const y = p.y + end * cy
        const x = p.x + end * cx + (inv ? -1 : 1) * (small ? 9 : 18)
        const thin = h < 620 && !small
        const controlY =
          s.mode === 'map'
            ? small
              ? 161
              : thin
                ? 100
                : 137
            : s.mode === 'variants'
              ? small
                ? 117
                : thin
                  ? 100
                  : 137
              : small
                ? 113
                : thin
                  ? 49
                  : 85
        const top = clamp(y - (small ? 6 : 10), controlY, h - hh - (small ? 124 : thin ? 55 : 85))
        const left = clamp(x - (inv ? hw : 0), small ? 14 : 23, w - hw - (small ? 13 : 28))
        const area = { x: left, y: top, w: hw, h: hh }
        const tx = left + (inv ? hw + 6 : -6),
          ty = top + (small ? 6 : 10)
        let penalty = j * 4
        if (areas.some((q) => overlaps(q, area))) penalty += 120
        const dist = Math.abs(tx - x) + Math.abs(ty - y)
        penalty += dist * 0.29
        if (left + hw > w - (small ? 48 : 80) && Math.abs(ty - h * 0.5) < 112) penalty += 68
        for (const obj of candidates) {
          const dx = clamp(obj.x, left, left + hw) - obj.x,
            dy = clamp(obj.y, top, top + hh) - obj.y
          const d = Math.hypot(dx, dy)
          if (d < obj.r + 3) penalty += obj.id === p.id ? 190 : obj.r > h * 0.028 ? 85 : 16
        }
        if (penalty < best) {
          best = penalty
          win = area
          bx = p.x + p.r * cx * 0.916
          by = p.y + p.r * cy * 0.916
          endX = tx
          endY = ty
        }
      }
      if (!win || (best > 98 && !main && !pinned)) {
        if (match) node.wrap.classList.add('ring-only')
        else used.delete(p.id)
        continue
      }
      if (main) node.sub.textContent = index[p.id].title
      else node.sub.textContent = index[p.id].short
      areas.push(win)
      const right = endX < win.x
      node.tag.style.width = px(hw)
      node.tag.style.textAlign = right ? 'left' : 'right'
      node.tag.style.transform = 'translate3d(' + px(win.x - p.x) + ',' + px(win.y - p.y) + ',0)'
      const dx = bx - p.x,
        dy = by - p.y,
        ex = endX - p.x,
        ey = endY - p.y
      const joint = ex + (right ? -1 : 1) * Math.min(Math.abs(dx - ex) * 0.48, small ? 14 : 26)
      node.path.setAttribute('d', 'M' + dx + ' ' + dy + ' L' + joint + ' ' + ey + ' H' + ex)
      for (const d of [node.dot, node.pulse]) {
        d.setAttribute('cx', String(dx))
        d.setAttribute('cy', String(dy))
      }
      count++
    }
    this.items.forEach((n, id) => {
      n.wrap.hidden = !used.has(id)
      n.tag.tabIndex = n.wrap.hidden || n.wrap.classList.contains('ring-only') || s.pauseControls ? -1 : 0
    })
  }
  dispose() {
    this.layer.replaceChildren()
  }
}
