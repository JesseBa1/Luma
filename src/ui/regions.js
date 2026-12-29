// Source-space motion limits, traced on the 836 x 470 composition.
// R: foliage, G: water, B: light only. Empty pixels never move with wind or waves.
// A path is an *outer* limit. Feather inwards so the blur cannot reach a road,
// shore, fence or skyline. Coordinates do not depend on the monitor crop.
const motionRegions={
  60:{ // wind on the hill
    leaves:'M550 290 Q584 246 634 230 Q704 214 749 300 L738 320 H660 L634 312 L599 322 H542Z',
    light:'M-8 382 L170 370 L338 359 L467 353 L570 344 L730 340 L844 339 V478 H-8Z M-3 453 L135 420 L249 398 L251 388 L360 365 L453 342 L464 354 L351 383 L279 399 L277 409 L149 437 L-3 468Z'
  },
  62:{ // lavender. The bee uses these same supported tips.
    leaves:'M-8 221 L19 223 L38 206 L67 211 L87 222 L109 196 L136 199 L131 259 L157 246 L181 286 L198 261 L217 269 L247 248 L276 296 L309 276 L348 315 L355 400 L299 455 L115 459 L-8 430Z M530 423 L612 358 L642 354 L647 289 L678 280 L717 313 L761 349 L821 284 H844 V431 L724 458 L580 459Z'
  },
  64:{ // no houses, rails, stones, chimney or path in the flower beds
    leaves:'M-8 246 L44 231 L73 245 L84 268 L99 276 L121 273 L151 273 L160 277 L176 275 L202 282 L250 273 L271 322 L255 371 L184 409 L147 439 L76 468 H-8Z M634 264 L684 230 L734 219 L774 213 L808 199 L844 191 V366 L771 360 L703 338 L653 325 L628 301Z M423 -8 H729 L731 76 L671 94 L615 142 L562 114 L482 99 L423 69Z'
  },
  65:{ // torii, three near rocks, blossom branch, lower right ledge
    leaves:'M126 -6 H429 V69 L327 82 L318 133 L171 128 L117 81Z M564 -8 H844 V130 H712 L698 93 L565 86Z M17 247 L51 224 L87 219 L119 255 L95 284 L132 282 L161 337 L125 355 L80 337 L34 346 L6 325Z',
    water:'M121 290 H510 L519 307 H664 L670 290 H844 V446 L791 437 L740 447 L714 478 H355 L335 448 L296 439 L296 414 L278 384 L236 375 L193 386 L180 396 L166 361 L148 356 L159 328 L134 296Z M298 433 L303 414 L338 408 L379 410 L389 436 L377 445 L304 446Z'
  },
  66:{ // top bough and flower clusters. The bottom boundary is the near bank.
    leaves:'M105 -8 H540 L500 47 L398 47 L358 90 L306 77 L289 101 L210 80 L146 54Z M-8 120 L77 91 L133 95 L172 121 L133 155 L57 149 L-8 168Z M-8 277 L29 260 L80 284 L124 319 L94 350 L41 347 L-8 354Z M124 368 L163 356 L236 372 L241 424 L194 437 L128 416Z',
    water:'M143 263 L219 267 L170 281 L152 303 L175 321 L282 347 L384 369 L408 397 L459 418 L554 439 L615 477 H506 L391 441 L269 393 L153 345 L127 324Z M252 300 Q310 320 407 333 L455 351 L448 371 L390 351 L279 331Z M385 320 Q502 327 553 356 L585 394 L716 417 L762 439 L776 478 H685 Q620 441 527 426 L436 398 L473 374 L468 346Z M515 312 L604 333 L638 353 L654 378 L602 371 L594 349Z M330 282 L398 285 L485 316 L431 310Z M665 373 L786 395 L844 409 V464 L807 457 L783 419 L676 394Z'
  },
  69:{ // keep mill masonry, cliff and fence fixed
    leaves:'M-8 -8 H185 L178 77 L121 130 H-8Z M-8 226 L97 234 L136 277 L235 305 L320 345 L433 423 L451 478 H-8Z M618 399 L718 354 L799 326 L844 358 V478 H584Z',
    water:'M516 283 L616 255 L685 242 L844 235 V337 L761 331 L700 352 L644 380 L586 388 L543 343Z M581 349 L601 329 L625 330 L650 351 L623 356Z'
  },
  80:{ // the rail starts at (335,382). Leave a dry band above it and around both reefs.
    leaves:'M-8 398 L90 389 L159 416 L213 439 L175 455 L88 478 H-8Z M534 474 L628 421 L767 373 L844 328 V478 H535Z',
    water:'M-8 238 H347 L365 255 L469 256 L501 269 L511 289 L433 289 L376 315 L386 322 L473 325 L425 331 L385 342 L341 338 L300 355 L372 365 L329 374 L320 390 L261 398 L204 415 L153 411 L89 387 L-8 374Z'
  },
  40:{ // bay, parapet and distant village
    leaves:'M-8 -8 H152 L111 34 L72 45 L60 95 L72 132 L24 158 H-8Z M-8 286 L54 282 L95 297 L129 328 L115 344 L6 344 L-8 335Z',
    water:'M60 283 L249 272 L306 250 L581 246 L844 240 V340 H137 L101 295 L60 292Z'
  },
  41:{leaves:'M51 -8 H305 L310 66 L253 84 L275 122 L209 179 L75 189 L54 165 L134 110 L159 87 L54 73Z'},
  42:{ // cosmos and harebells, with space between the two stems
    leaves:'M741 163 L779 136 L814 142 L810 182 L790 199 L813 252 L802 259 L771 204 L735 201Z M700 220 L739 198 L763 208 L741 236 L780 291 L765 294 L726 246 L695 251Z M-8 343 L47 326 L85 377 L103 432 L6 457 L-8 429Z M750 330 L791 301 L844 329 V407 L799 417 L737 378Z'
  },
  43:{leaves:'M-8 -8 H440 V135 L337 184 L212 135 L194 219 L167 259 L110 294 H-8Z'},
  48:{leaves:'M391 -8 H844 V174 H712 L724 125 H572 L582 68 H443Z',
      water:'M320 390 L497 402 L829 426 L844 451 L694 457 L452 412Z'},
  49:{leaves:'M158 -8 H535 V61 L449 53 L426 121 L350 112 L303 158 H239 L221 119 L163 117Z M594 -8 H844 V159 L742 153 L772 87 L604 91Z'}
};

// Rasterise only on a scene change, never during a frame. The canvas holds
// geometric weights alone. The source photo and its mip chain stay untouched.
function regionMap(regions){
  const canvas=new OffscreenCanvas(1672,941);
  const ctx=canvas.getContext('2d',{alpha:false});
  ctx.scale(canvas.width/836,canvas.height/470);
  ctx.lineJoin='round';
  for(const [key,color,width] of [['leaves','#f00',8],['water','#0f0',5],['light','#00f',6]]){
    if(!regions[key])continue;
    const path=new Path2D(regions[key]);
    ctx.save();
    ctx.clip(path,'evenodd');
    ctx.fillStyle=color;
    ctx.fillRect(0,0,836,470);
    // A stack of thin inner strokes gives the vertex weights a soft edge.
    ctx.strokeStyle='#000';
    for(let i=8;i>=1;i--){
      ctx.lineWidth=2*width*i/8;
      ctx.globalAlpha=1/i;
      ctx.stroke(path);
    }
    ctx.restore();
  }
  return canvas;
}
