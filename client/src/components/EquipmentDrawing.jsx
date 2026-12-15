import React, { useId } from 'react';
import { ASSETS } from '../utils/telemetry.js';

/* Original isometric equipment illustrations (borderline blueprint style).
   Used only as the labelled schematic fallback for inspection when the
   3D viewport is unavailable: axis centrelines, dimension ticks and
   leader labels are static drawing annotations, not live telemetry.
   The palette and background below are self-contained (a fixed dark
   bay plate), so the drawing reads correctly under either app theme
   without depending on parent CSS variables. Every tone is strictly
   neutral gray — equal red/green/blue components, including the
   semi-transparent gradient stops: each tone maps to the gray of
   near-equal perceived lightness, so face shading, isometric depth,
   outlines and label contrast are retained without any hue. */

function CentreMark({ x, y }) {
  return (
    <g stroke="#c8c8c8" strokeWidth="1" opacity=".8">
      <path d={`M${x - 13} ${y}h7M${x + 6} ${y}h7M${x} ${y - 13}v7M${x} ${y + 6}v7`} fill="none" />
      <circle cx={x} cy={y} r="1.6" fill="#c8c8c8" stroke="none" />
    </g>
  );
}

function Tag({ x, y, anchor = 'start', children }) {
  return (
    <text x={x} y={y} textAnchor={anchor} fill="#cccccc" fontSize="8.5" fontWeight="600"
      letterSpacing="1.7" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace">{children}</text>
  );
}

function Leader({ d, x, y }) {
  return (
    <g>
      <path d={d} fill="none" stroke="#7f7f7f" strokeWidth="1" opacity=".85" />
      <circle cx={x} cy={y} r="2.2" fill="#d4d4d4" />
    </g>
  );
}

function Plinth() {
  return (
    <g strokeLinejoin="round">
      <ellipse cx="287" cy="240" rx="178" ry="15" fill="#0e0e0e" opacity=".55" stroke="none" />
      {/* front faces (thickness) */}
      <path d="M122 193 L286 235 L286 246 L122 204 Z" fill="#181818" stroke="#7b7b7b" strokeWidth="1.2" />
      <path d="M286 235 L452 194 L452 205 L286 246 Z" fill="#1e1e1e" stroke="#7b7b7b" strokeWidth="1.2" />
      {/* top face */}
      <path d="M122 193 L288 152 L452 194 L286 235 Z" fill="#272727" fillOpacity=".94" stroke="#b7b7b7" strokeWidth="1.5" />
      <path d="M141 194 L288 165 L433 195 L286 223 Z" fill="none" stroke="#7b7b7b" strokeWidth="1" strokeDasharray="5 5" opacity=".55" />
      <path d="M122 193 L288 152 L452 194" fill="none" stroke="#d9d9d9" strokeWidth="1.4" opacity=".65" />
      {/* corner bolt holes */}
      <g fill="#111111" stroke="#b7b7b7" strokeWidth="1">
        <circle cx="151" cy="193" r="3" /><circle cx="288" cy="172" r="3" />
        <circle cx="424" cy="194" r="3" /><circle cx="286" cy="215" r="3" />
      </g>
      {/* ruler ticks along both front edges */}
      <path d="M140 209v5M158 213v5M177 218v5M195 223v5M213 227v5M232 232v5M250 237v5M269 241v5
               M304 242v5M323 237v5M341 233v5M360 228v5M378 224v5M397 219v5M415 215v5M434 210v5"
        fill="none" stroke="#b7b7b7" strokeWidth="1.1" opacity=".7" />
    </g>
  );
}

function MotorDrawing({ id }) {
  const metal = `url(#${id('metal')})`;
  const top = `url(#${id('top')})`;
  const dark = `url(#${id('dark')})`;
  const pipe = `url(#${id('pipe')})`;
  const accent = `url(#${id('accent')})`;
  return (
    <g strokeLinejoin="round">
      <path d="M172 153 L438 90" fill="none" stroke="#bcbcbc" strokeWidth="1" strokeDasharray="14 4 2 4" opacity=".55" />

      {/* mounting pads */}
      <g stroke="#b7b7b7" strokeWidth="1.3">
        <path d="M256 208 L314 196 L314 203 L256 215 Z" fill="#181818" />
        <path d="M298 191 L314 196 L314 203 L298 198 Z" fill="#202020" />
        <path d="M240 203 L298 191 L314 196 L256 208 Z" fill={dark} />
        <path d="M336 188 L388 177 L388 183 L336 194 Z" fill="#181818" />
        <path d="M372 172 L388 177 L388 183 L372 178 Z" fill="#202020" />
        <path d="M320 183 L372 172 L388 177 L336 188 Z" fill={dark} />
      </g>
      <g fill="#0d0d0d" stroke="#7f7f7f" strokeWidth="1">
        <ellipse cx="252" cy="202" rx="4" ry="2" transform="rotate(-14 252 202)" />
        <ellipse cx="302" cy="193" rx="4" ry="2" transform="rotate(-14 302 193)" />
        <ellipse cx="332" cy="182" rx="4" ry="2" transform="rotate(-14 332 182)" />
        <ellipse cx="376" cy="175" rx="4" ry="2" transform="rotate(-14 376 175)" />
      </g>

      {/* rear fan cover */}
      <ellipse cx="207" cy="143" rx="17" ry="49" transform="rotate(-14 207 143)" fill={dark} stroke="#b7b7b7" strokeWidth="1.4" />
      <ellipse cx="204" cy="144" rx="11" ry="38" transform="rotate(-14 204 144)" fill="none" stroke="#7f7f7f" strokeWidth="1" opacity=".7" />
      <ellipse cx="201" cy="145" rx="6" ry="26" transform="rotate(-14 201 145)" fill="#202020" stroke="#676767" strokeWidth="1" />
      <g transform="rotate(-14 207 143)" fill="none" stroke="#7f7f7f" strokeWidth="1.1" opacity=".55">
        <path d="M196 112c5 18 5 44 0 62M207 104c6 24 6 52 0 76M218 112c-5 18-5 44 0 62" />
      </g>

      {/* stator body + axial cooling fins + ring bands */}
      <path d="M205 89 L335 58 L361 162 L231 193 Z" fill={metal} stroke="#bebebe" strokeWidth="1.5" />
      <path d="M205 89 L335 58" fill="none" stroke="#dedede" strokeWidth="1.6" opacity=".8" />
      <g fill="none" stroke="#bbbbbb" strokeWidth="1.1" opacity=".55">
        <path d="M210 108 L340 77M214 124 L344 93M222 158 L352 127M226 174 L356 143" />
      </g>
      <g fill="none" stroke="#bbbbbb" strokeWidth="1.2" opacity=".35">
        <path d="M244 80 C258 122 264 152 270 184M312 64 C326 104 332 136 338 168" />
      </g>

      {/* front endbell, bolt circle, bearing boss */}
      <ellipse cx="348" cy="110" rx="26" ry="55" transform="rotate(-14 348 110)" fill="#373737" stroke="#bebebe" strokeWidth="1.5" />
      <ellipse cx="348" cy="110" rx="19" ry="44" transform="rotate(-14 348 110)" fill="#2a2a2a" stroke="#7f7f7f" strokeWidth="1" />
      <ellipse cx="348" cy="110" rx="12" ry="31" transform="rotate(-14 348 110)" fill="#212121" stroke="#676767" strokeWidth="1" />
      <g transform="rotate(-14 348 110)" fill="#d4d4d4">
        <circle cx="348" cy="63" r="2" /><circle cx="363" cy="77" r="2" /><circle cx="370" cy="110" r="2" /><circle cx="363" cy="143" r="2" />
        <circle cx="348" cy="157" r="2" /><circle cx="333" cy="143" r="2" /><circle cx="326" cy="110" r="2" /><circle cx="333" cy="77" r="2" />
      </g>
      <ellipse cx="355" cy="108" rx="12" ry="24" transform="rotate(-14 355 108)" fill={dark} stroke="#bebebe" strokeWidth="1.3" />
      <ellipse cx="357" cy="108" rx="6" ry="14" transform="rotate(-14 357 108)" fill="#1d1d1d" stroke="#7f7f7f" strokeWidth="1" />

      {/* diameter dimension on the front face (drawn before the shaft crosses it) */}
      <g stroke="#bcbcbc" fill="none">
        <path d="M335 58 H386M361 162 H386" stroke="#7f7f7f" strokeWidth="1" strokeDasharray="4 4" opacity=".65" />
        <path d="M388 58 V162" strokeWidth="1.3" />
        <path d="M380 58 H396M380 162 H396" strokeWidth="1.6" />
      </g>
      <text x="395" y="110" transform="rotate(-90 395 110)" textAnchor="middle" fill="#c8c8c8" fontSize="10" fontFamily="ui-monospace, Menlo, monospace">Ø</text>

      {/* shaft with step + keyway */}
      <path d="M356 101 L414 87 L418 99 L360 113 Z" fill={pipe} stroke="#bebebe" strokeWidth="1.3" />
      <ellipse cx="416" cy="93" rx="3.5" ry="6.5" transform="rotate(-14 416 93)" fill="#414141" stroke="#bebebe" strokeWidth="1" />
      <path d="M392 92 L395 104" fill="none" stroke="#1a1a1a" strokeWidth="1.5" />
      <path d="M402 93 L411 91" fill="none" stroke="#1a1a1a" strokeWidth="2" strokeLinecap="round" />

      {/* lifting eye */}
      <path d="M222 88 V76" fill="none" stroke="#bebebe" strokeWidth="2.5" />
      <ellipse cx="222" cy="67" rx="6" ry="9" transform="rotate(-10 222 67)" fill="none" stroke={accent} strokeWidth="2.5" />
      <path d="M216 84 L219 79 L225 79 L228 84 L225 89 L219 89 Z" fill={dark} stroke="#bebebe" strokeWidth="1" />

      {/* terminal box: flange, front/end/top faces, lid seam, gland + cable */}
      <path d="M238 82 L290 70 L312 77 L260 89 Z" fill="#252525" stroke="#bebebe" strokeWidth="1.3" />
      <path d="M264 86 L306 76 L306 51 L264 61 Z" fill={metal} stroke="#bebebe" strokeWidth="1.4" />
      <path d="M286 71 L306 76 L306 51 L286 46 Z" fill="#4b4b4b" stroke="#bebebe" strokeWidth="1.4" />
      <path d="M244 56 L286 46 L306 51 L264 61 Z" fill={top} stroke="#bebebe" strokeWidth="1.4" />
      <path d="M249 55 L285 47 L301 51 L267 59 Z" fill="none" stroke="#d9d9d9" strokeWidth="1" opacity=".65" />
      <path d="M268 68 L302 60M268 76 L302 68" fill="none" stroke="#252525" strokeWidth="1.2" opacity=".6" />
      <g fill="#d4d4d4"><circle cx="257" cy="57" r="1.7" /><circle cx="292" cy="49" r="1.7" /><circle cx="301" cy="53" r="1.7" /><circle cx="268" cy="60" r="1.7" /></g>
      <path d="M306 58 L315 60 L315 67 L306 65 Z" fill={dark} stroke="#bebebe" strokeWidth="1.2" />
      <path d="M315 63 C324 68 328 80 322 92 C318 100 312 104 306 106" fill="none" stroke="#2b2b2b" strokeWidth="4" strokeLinecap="round" />
      <path d="M315 63 C324 68 328 80 322 92 C318 100 312 104 306 106" fill="none" stroke="#b7b7b7" strokeWidth="1.2" strokeLinecap="round" opacity=".8" />

      {/* nameplate riveted to the stator */}
      <path d="M287 114 L316 107 L322 129 L293 136 Z" fill="#1f1f1f" stroke="#bebebe" strokeWidth="1.2" />
      <path d="M295 119 L312 115M297 127 L314 123" fill="none" stroke="#7f7f7f" strokeWidth="1.2" />
      <g fill="#d4d4d4"><circle cx="290" cy="117" r="1.3" /><circle cx="319" cy="125" r="1.3" /><circle cx="316" cy="110" r="1.3" /><circle cx="297" cy="132" r="1.3" /></g>

      {/* cast feet (webs over pads + body underside) */}
      <path d="M288 176 L298 179 L300 200 L290 197 Z" fill="#252525" stroke="#bebebe" strokeWidth="1.2" />
      <path d="M252 184 L288 176 L290 197 L254 205 Z" fill="#373737" stroke="#bebebe" strokeWidth="1.3" />
      <ellipse cx="271" cy="191" rx="7" ry="3.5" transform="rotate(-14 271 191)" fill="#181818" stroke="#7f7f7f" strokeWidth="1" />
      <path d="M366 156 L376 159 L378 180 L368 177 Z" fill="#252525" stroke="#bebebe" strokeWidth="1.2" />
      <path d="M332 164 L366 156 L368 177 L334 185 Z" fill="#373737" stroke="#bebebe" strokeWidth="1.3" />
      <ellipse cx="350" cy="171" rx="7" ry="3.5" transform="rotate(-14 350 171)" fill="#181818" stroke="#7f7f7f" strokeWidth="1" />

      <CentreMark x={218} y={141} />
      <CentreMark x={348} y={110} />

      <Tag x={64} y={72}>FAN COVER</Tag>
      <Leader d="M132 68 H158 L192 104" x={196} y={108} />
      <Tag x={484} y={64} anchor="end">SHAFT</Tag>
      <Leader d="M444 68 L422 88" x={418} y={92} />
    </g>
  );
}

function CompressorDrawing({ id }) {
  const metal = `url(#${id('metal')})`;
  const top = `url(#${id('top')})`;
  const dark = `url(#${id('dark')})`;
  const pipe = `url(#${id('pipe')})`;
  const accent = `url(#${id('accent')})`;
  return (
    <g strokeLinejoin="round">
      <path d="M158 170 L452 99" fill="none" stroke="#bcbcbc" strokeWidth="1" strokeDasharray="14 4 2 4" opacity=".55" />

      {/* saddle pads */}
      <g stroke="#b7b7b7" strokeWidth="1.3">
        <path d="M254 212 L308 201 L308 208 L254 219 Z" fill="#181818" />
        <path d="M238 207 L292 196 L308 201 L254 212 Z" fill={dark} />
        <path d="M344 191 L394 180 L394 187 L344 198 Z" fill="#181818" />
        <path d="M328 186 L378 175 L394 180 L344 191 Z" fill={dark} />
      </g>
      <g fill="#0d0d0d" stroke="#7f7f7f" strokeWidth="1">
        <ellipse cx="250" cy="208" rx="4" ry="2" transform="rotate(-14 250 208)" />
        <ellipse cx="296" cy="199" rx="4" ry="2" transform="rotate(-14 296 199)" />
        <ellipse cx="340" cy="187" rx="4" ry="2" transform="rotate(-14 340 187)" />
        <ellipse cx="382" cy="178" rx="4" ry="2" transform="rotate(-14 382 178)" />
      </g>

      {/* air receiver vessel */}
      <ellipse cx="200" cy="160" rx="21" ry="47" transform="rotate(-14 200 160)" fill={dark} stroke="#bebebe" strokeWidth="1.4" />
      <ellipse cx="200" cy="160" rx="14" ry="35" transform="rotate(-14 200 160)" fill="#2a2a2a" stroke="#7f7f7f" strokeWidth="1" opacity=".8" />
      <path d="M189 114 L369 70 L391 162 L211 206 Z" fill={metal} stroke="#bebebe" strokeWidth="1.5" />
      <path d="M189 114 L369 70" fill="none" stroke="#dedede" strokeWidth="1.6" opacity=".8" />
      <path d="M197 146 L377 102" fill="none" stroke="#d9d9d9" strokeWidth="1.2" opacity=".5" />
      <path d="M206 186 L386 142" fill="none" stroke="#d9d9d9" strokeWidth="1" opacity=".25" />
      <path d="M229 104 C240 136 246 166 251 196M288 90 C299 122 305 152 310 182M340 77 C351 109 357 139 362 169"
        fill="none" stroke="#bbbbbb" strokeWidth="1.2" opacity=".4" />
      <ellipse cx="380" cy="116" rx="22" ry="47" transform="rotate(-14 380 116)" fill="#373737" stroke="#bebebe" strokeWidth="1.5" />
      <ellipse cx="380" cy="116" rx="15" ry="36" transform="rotate(-14 380 116)" fill="#2a2a2a" stroke="#7f7f7f" strokeWidth="1" />
      <ellipse cx="380" cy="116" rx="8" ry="24" transform="rotate(-14 380 116)" fill="#212121" stroke="#676767" strokeWidth="1" />

      {/* saddle bands strapping the vessel */}
      <path d="M218 107 L234 103 L256 195 L240 199 Z" fill="#252525" fillOpacity=".95" stroke="#bebebe" strokeWidth="1.2" />
      <path d="M311 84 L327 80 L349 172 L333 176 Z" fill="#252525" fillOpacity=".95" stroke="#bebebe" strokeWidth="1.2" />
      <g fill="#d4d4d4"><circle cx="225" cy="135" r="2" /><circle cx="233" cy="171" r="2" /><circle cx="318" cy="112" r="2" /><circle cx="326" cy="148" r="2" /></g>

      {/* saddle supports (webs over vessel underside + pads) */}
      <path d="M282 180 L292 183 L294 205 L284 202 Z" fill="#252525" stroke="#bebebe" strokeWidth="1.2" />
      <path d="M248 188 L282 180 L284 202 L250 210 Z" fill="#373737" stroke="#bebebe" strokeWidth="1.3" />
      <ellipse cx="266" cy="196" rx="7" ry="3.5" transform="rotate(-14 266 196)" fill="#181818" stroke="#7f7f7f" strokeWidth="1" />
      <path d="M368 161 L378 164 L380 185 L370 182 Z" fill="#252525" stroke="#bebebe" strokeWidth="1.2" />
      <path d="M336 168 L368 161 L370 182 L338 189 Z" fill="#373737" stroke="#bebebe" strokeWidth="1.3" />
      <ellipse cx="353" cy="175" rx="7" ry="3.5" transform="rotate(-14 353 175)" fill="#181818" stroke="#7f7f7f" strokeWidth="1" />

      {/* receiver nameplate */}
      <path d="M271 154 L302 147 L306 162 L275 169 Z" fill="#1f1f1f" stroke="#bebebe" strokeWidth="1.2" />
      <path d="M277 157 L299 152M279 162 L301 157" fill="none" stroke="#7f7f7f" strokeWidth="1.2" />

      {/* deck plate on the vessel top */}
      <path d="M247 113 L327 94 L327 100 L247 119 Z" fill="#181818" stroke="#bebebe" strokeWidth="1.2" />
      <path d="M221 106 L301 87 L327 94 L247 113 Z" fill="#252525" stroke="#bebebe" strokeWidth="1.3" />
      <g fill="#d4d4d4"><circle cx="235" cy="108" r="1.8" /><circle cx="285" cy="96" r="1.8" /><circle cx="315" cy="98" r="1.8" /></g>

      {/* crankcase (kept low so the cylinder heads stay inside the banner crop) */}
      <path d="M264 101 L344 81 L344 67 L264 87 Z" fill={metal} stroke="#bebebe" strokeWidth="1.4" />
      <path d="M320 74 L344 81 L344 67 L320 60 Z" fill="#4b4b4b" stroke="#bebebe" strokeWidth="1.4" />
      <path d="M240 80 L320 60 L344 67 L264 87 Z" fill={top} stroke="#bebebe" strokeWidth="1.4" />
      <path d="M268 94 L340 77" fill="none" stroke="#252525" strokeWidth="1.2" opacity=".55" />
      <g fill="#d4d4d4"><circle cx="272" cy="84" r="1.8" /><circle cx="272" cy="95" r="1.8" /><circle cx="336" cy="78" r="1.8" /></g>
      {/* oil sight glass on the end face */}
      <circle cx="332" cy="70" r="5" fill="#252525" stroke="#c8c8c8" strokeWidth="1.3" />
      <path d="M328 72 H336" fill="none" stroke="#bcbcbc" strokeWidth="1.2" />
      {/* breather */}
      <path d="M248 80 V72" fill="none" stroke="#bebebe" strokeWidth="2.5" />
      <ellipse cx="248" cy="70" rx="6" ry="3" fill={accent} stroke="#252525" strokeWidth="1" />

      {/* twin finned cylinders + heads */}
      <path d="M268 86 L290 81 L290 65 L268 70 Z" fill={metal} stroke="#bebebe" strokeWidth="1.4" />
      <path d="M290 81 L278 77 L278 61 L290 65 Z" fill="#4b4b4b" stroke="#bebebe" strokeWidth="1.4" />
      <g fill="none" stroke="#bbbbbb" strokeWidth="1.2" opacity=".65">
        <path d="M268 81 L290 76M268 76 L290 71M268 71 L290 66" />
      </g>
      <g fill="none" stroke="#bbbbbb" strokeWidth="1" opacity=".5">
        <path d="M290 76 L278 72M290 71 L278 67M290 66 L278 62" />
      </g>
      <path d="M264 72 L294 65 L294 57 L264 64 Z" fill="#404040" stroke="#bebebe" strokeWidth="1.3" />
      <path d="M294 65 L284 62 L284 54 L294 57 Z" fill="#4b4b4b" stroke="#bebebe" strokeWidth="1.3" />
      <path d="M264 64 L294 57 L284 54 L254 61 Z" fill={top} stroke="#bebebe" strokeWidth="1.3" />
      <g fill="#d4d4d4"><circle cx="272" cy="68" r="1.8" /><circle cx="286" cy="65" r="1.8" /></g>
      <circle cx="279" cy="63" r="3" fill="#252525" stroke="#c8c8c8" strokeWidth="1.2" />

      <path d="M320 73 L342 68 L342 52 L320 57 Z" fill={metal} stroke="#bebebe" strokeWidth="1.4" />
      <path d="M342 68 L330 64 L330 49 L342 52 Z" fill="#4b4b4b" stroke="#bebebe" strokeWidth="1.4" />
      <g fill="none" stroke="#bbbbbb" strokeWidth="1.2" opacity=".65">
        <path d="M320 68 L342 63M320 63 L342 58M320 58 L342 53" />
      </g>
      <g fill="none" stroke="#bbbbbb" strokeWidth="1" opacity=".5">
        <path d="M342 63 L330 59M342 58 L330 54M342 53 L330 49" />
      </g>
      <path d="M316 59 L346 52 L346 44 L316 51 Z" fill="#404040" stroke="#bebebe" strokeWidth="1.3" />
      <path d="M346 52 L336 49 L336 41 L346 44 Z" fill="#4b4b4b" stroke="#bebebe" strokeWidth="1.3" />
      <path d="M316 51 L346 44 L336 41 L306 48 Z" fill={top} stroke="#bebebe" strokeWidth="1.3" />
      <g fill="#d4d4d4"><circle cx="324" cy="55" r="1.8" /><circle cx="338" cy="52" r="1.8" /></g>
      <circle cx="331" cy="50" r="3" fill="#252525" stroke="#c8c8c8" strokeWidth="1.2" />

      {/* intercooler pipe between heads */}
      <path d="M294 60 C304 50 312 50 318 54" fill="none" stroke={pipe} strokeWidth="6" strokeLinecap="round" />
      <path d="M294 60 C304 50 312 50 318 54" fill="none" stroke="#d4d4d4" strokeWidth="1.4" strokeLinecap="round" opacity=".8" />

      {/* spoked flywheel on the crankshaft (front face) */}
      <g transform="rotate(18 305 94)">
        <ellipse cx="305" cy="94" rx="37" ry="24" fill="none" stroke="#676767" strokeWidth="1.2" opacity=".7" />
        <ellipse cx="305" cy="94" rx="33" ry="21" fill="#292929" fillOpacity=".94" stroke={accent} strokeWidth="2.5" />
        <ellipse cx="305" cy="94" rx="24" ry="14" fill="none" stroke="#7f7f7f" strokeWidth="1.2" opacity=".8" />
        <g stroke="#bebebe" strokeWidth="2.4" strokeLinecap="round">
          <path d="M338 94 L307 94M321 112 L308 98M289 112 L302 98M272 94 L303 94M289 76 L302 90M321 76 L308 90" />
        </g>
        <ellipse cx="305" cy="94" rx="7" ry="5" fill={accent} stroke="#252525" strokeWidth="1" />
        <circle cx="305" cy="94" r="1.8" fill="#1c1c1c" />
      </g>

      {/* safety valve */}
      <path d="M346 76 L358 76 L356 68 L348 68 Z" fill={dark} stroke="#bebebe" strokeWidth="1.2" />
      <path d="M350 68 V56 M354 68 V56 M348 56 H356" fill="none" stroke="#bebebe" strokeWidth="2" />
      <circle cx="352" cy="50" r="4" fill="none" stroke={accent} strokeWidth="1.8" />
      <path d="M356 62 L364 60" fill="none" stroke="#bebebe" strokeWidth="3" strokeLinecap="round" />

      {/* pressure gauge */}
      <path d="M364 74 L366 69" fill="none" stroke="#636363" strokeWidth="4" strokeLinecap="round" />
      <circle cx="368" cy="58" r="12" fill="#252525" stroke="#bebebe" strokeWidth="2" />
      <circle cx="368" cy="58" r="9" fill="#1d1d1d" stroke="#676767" strokeWidth="1" />
      <g stroke="#d4d4d4" strokeWidth="1.2">
        <path d="M368 49v3M376 54l-2 2M376 62l-2-2M368 67v-3M360 62l2-2M360 54l2 2" />
      </g>
      <path d="M368 58 L374 52" fill="none" stroke="#bcbcbc" strokeWidth="2" strokeLinecap="round" />
      <circle cx="368" cy="58" r="1.8" fill={accent} />
      <path d="M360 52 A11 11 0 0 1 367 47" fill="none" stroke="#d9d9d9" strokeWidth="1.5" opacity=".6" />

      {/* axial outlet pipe + flange on the front dished end */}
      <path d="M378 109 L426 97 L430 117 L382 123 Z" fill={pipe} stroke="#bebebe" strokeWidth="1.3" />
      <ellipse cx="384" cy="114" rx="6" ry="13" transform="rotate(-14 384 114)" fill={dark} stroke="#bebebe" strokeWidth="1.2" />
      <ellipse cx="428" cy="104" rx="5" ry="11" transform="rotate(-14 428 104)" fill="#373737" stroke="#bebebe" strokeWidth="1.3" />
      <ellipse cx="428" cy="104" rx="2.5" ry="6" transform="rotate(-14 428 104)" fill="#181818" stroke="#7f7f7f" strokeWidth="1" />
      <g fill="#d4d4d4"><circle cx="428" cy="96" r="1.5" /><circle cx="428" cy="112" r="1.5" /></g>

      {/* diameter dimension on the rear dished end */}
      <g stroke="#bcbcbc" fill="none">
        <path d="M189 114 H166M211 206 H166" stroke="#7f7f7f" strokeWidth="1" strokeDasharray="4 4" opacity=".65" />
        <path d="M162 114 V206" strokeWidth="1.3" />
        <path d="M154 114 H170M154 206 H170" strokeWidth="1.6" />
      </g>
      <text x="156" y="160" transform="rotate(-90 156 160)" textAnchor="middle" fill="#c8c8c8" fontSize="10" fontFamily="ui-monospace, Menlo, monospace">Ø</text>

      <CentreMark x={200} y={160} />
      <CentreMark x={380} y={116} />

      <Tag x={64} y={62}>TWIN CYLINDERS</Tag>
      <Leader d="M168 58 H214 L250 60" x={253} y={60} />
    </g>
  );
}

function PumpDrawing({ id }) {
  const metal = `url(#${id('metal')})`;
  const top = `url(#${id('top')})`;
  const dark = `url(#${id('dark')})`;
  const pipe = `url(#${id('pipe')})`;
  const accent = `url(#${id('accent')})`;
  return (
    <g strokeLinejoin="round">
      <path d="M158 163 L482 96" fill="none" stroke="#bcbcbc" strokeWidth="1" strokeDasharray="14 4 2 4" opacity=".55" />

      {/* pump mounting rail on the plinth */}
      <path d="M254 200 L362 173 L390 180 L282 207 Z" fill="#252525" stroke="#bebebe" strokeWidth="1.3" />
      <path d="M282 207 L390 180 L390 186 L282 213 Z" fill="#181818" stroke="#bebebe" strokeWidth="1.2" />

      {/* motor pads */}
      <g stroke="#b7b7b7" strokeWidth="1.3">
        <path d="M214 207 L258 198 L258 204 L214 213 Z" fill="#181818" />
        <path d="M200 202 L244 193 L258 198 L214 207 Z" fill={dark} />
        <path d="M254 198 L296 189 L296 195 L254 204 Z" fill="#181818" />
        <path d="M240 192 L282 184 L296 189 L254 198 Z" fill={dark} />
      </g>
      <g fill="#0d0d0d" stroke="#7f7f7f" strokeWidth="1">
        <ellipse cx="208" cy="203" rx="3.5" ry="1.8" transform="rotate(-14 208 203)" />
        <ellipse cx="246" cy="195" rx="3.5" ry="1.8" transform="rotate(-14 246 195)" />
      </g>

      {/* drive motor */}
      <ellipse cx="198" cy="154" rx="15" ry="37" transform="rotate(-14 198 154)" fill={dark} stroke="#bebebe" strokeWidth="1.4" />
      <ellipse cx="198" cy="154" rx="9" ry="27" transform="rotate(-14 198 154)" fill="none" stroke="#7f7f7f" strokeWidth="1" opacity=".7" />
      <path d="M189 118 L257 104 L275 176 L207 190 Z" fill={metal} stroke="#bebebe" strokeWidth="1.4" />
      <path d="M189 118 L257 104" fill="none" stroke="#dedede" strokeWidth="1.5" opacity=".8" />
      <g fill="none" stroke="#bbbbbb" strokeWidth="1.1" opacity=".55">
        <path d="M194 140 L262 126M199 158 L267 144M204 176 L272 162" />
      </g>
      <ellipse cx="266" cy="140" rx="17" ry="37" transform="rotate(-14 266 140)" fill="#373737" stroke="#bebebe" strokeWidth="1.4" />
      <ellipse cx="266" cy="140" rx="11" ry="27" transform="rotate(-14 266 140)" fill="#2a2a2a" stroke="#7f7f7f" strokeWidth="1" />
      <ellipse cx="271" cy="139" rx="8" ry="16" transform="rotate(-14 271 139)" fill={dark} stroke="#bebebe" strokeWidth="1.2" />
      <path d="M210 115 L236 110 L252 114 L226 119 Z" fill="#252525" stroke="#bebebe" strokeWidth="1.2" />
      <path d="M229 117 L249 113 L249 95 L229 99 Z" fill={metal} stroke="#bebebe" strokeWidth="1.3" />
      <path d="M233 109 L249 113 L249 95 L233 91 Z" fill="#4b4b4b" stroke="#bebebe" strokeWidth="1.3" />
      <path d="M213 95 L233 91 L249 95 L229 99 Z" fill={top} stroke="#bebebe" strokeWidth="1.3" />
      <g fill="#d4d4d4"><circle cx="220" cy="97" r="1.4" /><circle cx="240" cy="93" r="1.4" /></g>
      <path d="M200 117 V106" fill="none" stroke="#bebebe" strokeWidth="2" />
      <ellipse cx="200" cy="100" rx="4.5" ry="7" transform="rotate(-10 200 100)" fill="none" stroke={accent} strokeWidth="2" />

      {/* coupling guard legs (behind the guard shell) */}
      <path d="M291 154 V192M316 148 V184" fill="none" stroke="#636363" strokeWidth="4" strokeLinecap="round" />

      {/* bearing housing */}
      <path d="M312 108 L346 101 L358 147 L324 154 Z" fill={metal} stroke="#bebebe" strokeWidth="1.4" />
      <path d="M312 108 L346 101" fill="none" stroke="#dedede" strokeWidth="1.5" opacity=".8" />
      <ellipse cx="318" cy="131" rx="13" ry="24" transform="rotate(-14 318 131)" fill="#373737" stroke="#bebebe" strokeWidth="1.3" />
      <ellipse cx="352" cy="124" rx="13" ry="24" transform="rotate(-14 352 124)" fill="#2a2a2a" stroke="#bebebe" strokeWidth="1.3" />
      <ellipse cx="352" cy="124" rx="8" ry="16" transform="rotate(-14 352 124)" fill="#212121" stroke="#7f7f7f" strokeWidth="1" />
      <path d="M329 105 L341 151" fill="none" stroke="#bbbbbb" strokeWidth="1.1" opacity=".4" />
      <path d="M327 106 V96M331 105 V96" fill="none" stroke="#bebebe" strokeWidth="2" />
      <ellipse cx="329" cy="94" rx="7" ry="3.5" fill={accent} stroke="#252525" strokeWidth="1" />
      <circle cx="337" cy="135" r="4" fill="#252525" stroke="#c8c8c8" strokeWidth="1.2" />
      <path d="M334 136 H340" fill="none" stroke="#bcbcbc" strokeWidth="1.2" />

      {/* coupling guard shell over the shaft between motor and bearing housing */}
      <path d="M268 123 L318 113 C330 118 330 140 326 147 L276 157 C264 150 262 132 268 123 Z" fill={pipe} stroke="#bebebe" strokeWidth="1.4" />
      <path d="M268 123 L318 113" fill="none" stroke="#dedede" strokeWidth="1.5" opacity=".8" />
      <g fill="none" stroke="#252525" strokeWidth="1.4" opacity=".55">
        <path d="M283 120 C288 132 290 144 291 154M296 117 C301 129 303 141 304 151M308 114 C313 126 315 138 316 148" />
      </g>

      {/* volute casing: offset rear/mid/front shells give the spiral depth */}
      <ellipse cx="366" cy="122" rx="26" ry="52" transform="rotate(-14 366 122)" fill="#252525" stroke="#7f7f7f" strokeWidth="1.3" />
      <ellipse cx="378" cy="119" rx="27" ry="54" transform="rotate(-14 378 119)" fill="#2f2f2f" stroke="#7f7f7f" strokeWidth="1.2" />
      <ellipse cx="390" cy="116" rx="28" ry="55" transform="rotate(-14 390 116)" fill={metal} stroke="#bebebe" strokeWidth="1.6" />
      <ellipse cx="390" cy="116" rx="24" ry="49" transform="rotate(-14 390 116)" fill="none" stroke="#bbbbbb" strokeWidth="1" opacity=".3" />
      <ellipse cx="390" cy="116" rx="20" ry="43" transform="rotate(-14 390 116)" fill="none" stroke="#bbbbbb" strokeWidth="1.2" opacity=".55" />
      <ellipse cx="390" cy="116" rx="11" ry="24" transform="rotate(-14 390 116)" fill="#2a2a2a" stroke="#bebebe" strokeWidth="1.3" />
      <ellipse cx="390" cy="116" rx="6" ry="14" transform="rotate(-14 390 116)" fill="#181818" stroke="#676767" strokeWidth="1" />
      <g transform="rotate(-14 390 116)" fill="#d4d4d4">
        <circle cx="390" cy="96" r="1.8" /><circle cx="399" cy="103" r="1.8" /><circle cx="401" cy="116" r="1.8" /><circle cx="399" cy="129" r="1.8" />
        <circle cx="390" cy="136" r="1.8" /><circle cx="381" cy="129" r="1.8" /><circle cx="379" cy="116" r="1.8" /><circle cx="381" cy="103" r="1.8" />
      </g>

      {/* tangential discharge neck + top flange (flange kept inside the banner crop) */}
      <path d="M402 70 L408 58 L426 58 L423 74 Z" fill={pipe} stroke="#bebebe" strokeWidth="1.3" />
      <path d="M410 71 L413 60M420 73 L421 60" fill="none" stroke="#252525" strokeWidth="1.2" opacity=".6" />
      <ellipse cx="417" cy="58" rx="17" ry="6" fill="#4f4f4f" stroke="#bebebe" strokeWidth="1.3" />
      <ellipse cx="417" cy="58" rx="10" ry="3.5" fill="#181818" stroke="#676767" strokeWidth="1" />
      <g fill="#d4d4d4"><circle cx="405" cy="56" r="1.5" /><circle cx="429" cy="56" r="1.5" /><circle cx="417" cy="62" r="1.5" /></g>
      {/* flange width dimension */}
      <path d="M400 54 V48M434 54 V48" fill="none" stroke="#7f7f7f" strokeWidth="1" strokeDasharray="3 3" opacity=".7" />
      <path d="M400 46 H434M400 42 V50M434 42 V50" fill="none" stroke="#bcbcbc" strokeWidth="1.3" />

      {/* axial suction inlet + flange */}
      <path d="M392 106 L446 94 L450 114 L396 126 Z" fill={pipe} stroke="#bebebe" strokeWidth="1.3" />
      <ellipse cx="398" cy="114" rx="8" ry="17" transform="rotate(-14 398 114)" fill={dark} stroke="#bebebe" strokeWidth="1.2" />
      <ellipse cx="448" cy="104" rx="6" ry="12" transform="rotate(-14 448 104)" fill="#373737" stroke="#bebebe" strokeWidth="1.3" />
      <ellipse cx="448" cy="104" rx="3" ry="7" transform="rotate(-14 448 104)" fill="#181818" stroke="#7f7f7f" strokeWidth="1" />
      <g fill="#d4d4d4"><circle cx="448" cy="95" r="1.5" /><circle cx="448" cy="113" r="1.5" /></g>

      {/* feet: motor, bearing housing, volute casing */}
      <path d="M212 185 L232 181 L234 200 L214 204 Z" fill="#373737" stroke="#bebebe" strokeWidth="1.2" />
      <path d="M232 181 L241 184 L243 203 L234 200 Z" fill="#252525" stroke="#bebebe" strokeWidth="1.1" />
      <ellipse cx="223" cy="193" rx="5" ry="2.5" transform="rotate(-14 223 193)" fill="#181818" stroke="#7f7f7f" strokeWidth="1" />
      <path d="M250 175 L268 172 L270 190 L252 193 Z" fill="#373737" stroke="#bebebe" strokeWidth="1.2" />
      <ellipse cx="260" cy="183" rx="5" ry="2.5" transform="rotate(-14 260 183)" fill="#181818" stroke="#7f7f7f" strokeWidth="1" />
      <path d="M326 176 L356 169 L370 173 L340 180 Z" fill={dark} stroke="#bebebe" strokeWidth="1.2" />
      <path d="M352 145 L361 148 L363 171 L354 168 Z" fill="#252525" stroke="#bebebe" strokeWidth="1.1" />
      <path d="M328 150 L352 145 L354 168 L330 173 Z" fill="#373737" stroke="#bebebe" strokeWidth="1.2" />
      <path d="M360 190 L412 178 L426 183 L374 195 Z" fill={dark} stroke="#bebebe" strokeWidth="1.3" />
      <path d="M410 158 L420 156 L424 184 L414 186 Z" fill="#252525" stroke="#bebebe" strokeWidth="1.2" />
      <path d="M376 152 L410 158 L414 186 L380 192 Z" fill="#373737" stroke="#bebebe" strokeWidth="1.3" />
      <ellipse cx="397" cy="172" rx="8" ry="4" transform="rotate(-14 397 172)" fill="#181818" stroke="#7f7f7f" strokeWidth="1" />

      <CentreMark x={266} y={140} />
      <CentreMark x={352} y={124} />

      <Tag x={484} y={60} anchor="end">DISCHARGE</Tag>
      <Leader d="M416 62 H429 L433 59" x={434} y={58} />
      <Tag x={484} y={152} anchor="end">SUCTION</Tag>
      <Leader d="M458 158 V120" x={450} y={116} />
    </g>
  );
}

export default function EquipmentDrawing({ machine }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const id = suffix => `${uid}-${suffix}`;
  const pump = machine === 'Pump PX1';
  const compressor = machine === 'Compressor CX2';
  const code = ASSETS[machine]?.id ?? (pump ? 'PX–01' : compressor ? 'CX–02' : 'MK–07');
  const titleId = id('title');
  return (
    <svg className="equipment-drawing" viewBox="0 0 520 270" fill="none" role="img" aria-labelledby={titleId} focusable="false">
      <title id={titleId}>{machine} inspection schematic. Static drawing for orientation only — not live telemetry.</title>
      {/* Standalone dark-bay plate so the schematic is theme-independent. */}
      <rect x="0" y="0" width="520" height="270" fill="#121212" />
      <defs>
        <linearGradient id={id('metal')} x1="0" y1="0" x2="0.65" y2="1">
          <stop stopColor="#595959" /><stop offset=".45" stopColor="#3b3b3b" /><stop offset="1" stopColor="#282828" />
        </linearGradient>
        <linearGradient id={id('top')} x1="0" y1="0" x2="0.7" y2="1">
          <stop stopColor="#757575" /><stop offset=".55" stopColor="#4a4a4a" /><stop offset="1" stopColor="#2d2d2d" />
        </linearGradient>
        <linearGradient id={id('dark')} x1="0" y1="0" x2="0.6" y2="1">
          <stop stopColor="#303030" /><stop offset="1" stopColor="#1d1d1d" />
        </linearGradient>
        <linearGradient id={id('pipe')} x1="0" y1="0" x2="0.65" y2="1">
          <stop stopColor="#646464" /><stop offset="1" stopColor="#3c3c3c" />
        </linearGradient>
        <linearGradient id={id('accent')} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#d1d1d1" /><stop offset="1" stopColor="#bfbfbf" />
        </linearGradient>
        <radialGradient id={id('glow')}>
          <stop stopColor="#c3c3c3" stopOpacity=".18" /><stop offset="1" stopColor="#c3c3c3" stopOpacity="0" />
        </radialGradient>
        <pattern id={id('grid')} width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M24 0H0v24" stroke="#b8b8b8" strokeOpacity=".13" strokeWidth="1" fill="none" />
        </pattern>
      </defs>

      <ellipse cx="286" cy="132" rx="242" ry="128" fill={`url(#${id('glow')})`} />
      <rect x="52" y="12" width="424" height="244" fill={`url(#${id('grid')})`} opacity=".55" />
      <g fill="none" stroke="#7b7b7b">
        <circle cx="286" cy="128" r="122" strokeWidth="1" strokeDasharray="3 7" opacity=".16" />
        <ellipse cx="287" cy="194" rx="188" ry="52" strokeWidth="1" strokeDasharray="3 6" opacity=".22" />
        <path d="M64 46 V28 H82M470 28 H488 V46M488 224 V242 H470M82 242 H64 V224" strokeWidth="1.2" opacity=".5" />
        <path d="M64 194 H488" strokeWidth="1" strokeDasharray="2 8" opacity=".14" />
      </g>

      <Plinth />
      {pump ? <PumpDrawing id={id} /> : compressor ? <CompressorDrawing id={id} /> : <MotorDrawing id={id} />}

      {/* header/code sit inside the banner's vertical crop at desktop widths */}
      <rect x="64" y="42" width="6" height="6" fill="#d3d3d3" />
      <Tag x={76} y={50}>ASSET SCHEMATIC</Tag>
      <Tag x={64} y={226}>{code}</Tag>
    </svg>
  );
}
