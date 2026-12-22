import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';

import styles from './ArticleTypography.module.css';

type Point = {x: number; y: number};
type Size = {width: number; height: number};
type View = Point & {scale: number};
type Props = {src: string; alt: string; onClose: () => void};

const ORIGIN = {x: 0, y: 0};
const EMPTY_SIZE = {width: 0, height: 0};
const FIT_VIEW = {...ORIGIN, scale: 1};
const MIN_SCALE = 0.25;
const MAX_SCALE = 8;
const ZOOM_STEP = 1.25;
const ARROW_MOVEMENT: Record<string, Point> = {
  ArrowLeft: {x: 1, y: 0},
  ArrowRight: {x: -1, y: 0},
  ArrowUp: {x: 0, y: 1},
  ArrowDown: {x: 0, y: -1},
};

function imageFit(image: Size, viewport: Size): Size {
  if (!image.width || !image.height) return EMPTY_SIZE;
  const ratio = Math.min(1, viewport.width / image.width, viewport.height / image.height);
  return {width: image.width * ratio, height: image.height * ratio};
}

function constrainView(view: View, fitted: Size, viewport: Size): View {
  const x = Math.max(0, (fitted.width * view.scale - viewport.width) / 2);
  const y = Math.max(0, (fitted.height * view.scale - viewport.height) / 2);
  return {
    scale: view.scale,
    x: Math.max(-x, Math.min(x, view.x)),
    y: Math.max(-y, Math.min(y, view.y)),
  };
}

function viewportPoint(element: HTMLDivElement, clientX: number, clientY: number): Point {
  const {left, top, width, height} = element.getBoundingClientRect();
  return {x: clientX - left - width / 2, y: clientY - top - height / 2};
}

function zoomView(view: View, factor: number, from = ORIGIN, to = from): View {
  const scale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, view.scale * factor));
  const ratio = scale / view.scale;
  return {
    scale,
    x: to.x - (from.x - view.x) * ratio,
    y: to.y - (from.y - view.y) * ratio,
  };
}

function gesturePosition(point: Point, other?: Point): {center: Point; distance: number} {
  if (!other) return {center: point, distance: 1};
  return {
    center: {x: (point.x + other.x) / 2, y: (point.y + other.y) / 2},
    distance: Math.max(1, Math.hypot(point.x - other.x, point.y - other.y)),
  };
}

export default function ArticleImagePreview({src, alt, onClose}: Props) {
  const stage = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<{backdrop: boolean; moved: boolean} | null>(null);
  const lastTap = useRef<{point: Point; time: number; type: string} | null>(null);
  const [viewport, setViewport] = useState(EMPTY_SIZE);
  const [imageSize, setImageSize] = useState(EMPTY_SIZE);
  const [failed, setFailed] = useState(false);
  const [view, setView] = useState(FIT_VIEW);
  const [dragging, setDragging] = useState(false);
  const fitted = useMemo(() => imageFit(imageSize, viewport), [imageSize, viewport]);

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const measure = () => setViewport({width: element.clientWidth, height: element.clientHeight});
    measure();
    element.focus({preventScroll: true});
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const updateView = useCallback((change: (current: View) => View) => {
    setView((current) => constrainView(change(current), fitted, viewport));
  }, [fitted, viewport]);

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      if (!fitted.width || !event.deltaY) return;
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.height : 1;
      const factor = Math.exp(-event.deltaY * unit * 0.002);
      const point = viewportPoint(element, event.clientX, event.clientY);
      updateView((current) => zoomView(current, factor, point));
    };
    element.addEventListener('wheel', wheel, {passive: false});
    updateView((current) => current);
    return () => element.removeEventListener('wheel', wheel);
  }, [fitted.width, viewport.height, updateView]);

  function pointerDown(event: React.PointerEvent<HTMLDivElement>) {
    const active = pointers.current;
    if (event.button !== 0 || active.size >= 2) return;
    if (active.size === 0) {
      gesture.current = {backdrop: event.target === event.currentTarget, moved: false};
    } else if (gesture.current) {
      gesture.current.moved = true;
      lastTap.current = null;
      setDragging(true);
    }
    active.set(event.pointerId, viewportPoint(event.currentTarget, event.clientX, event.clientY));
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function pointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const active = pointers.current;
    const previous = active.get(event.pointerId);
    const interaction = gesture.current;
    if (!previous || !interaction) return;
    const next = viewportPoint(event.currentTarget, event.clientX, event.clientY);
    if (!interaction.moved) {
      if (Math.hypot(next.x - previous.x, next.y - previous.y) < 4) return;
      interaction.moved = true;
      lastTap.current = null;
      setDragging(true);
    }
    const other = Array.from(active).find(([id]) => id !== event.pointerId)?.[1];
    const from = gesturePosition(previous, other);
    const to = gesturePosition(next, other);
    active.set(event.pointerId, next);
    updateView((current) => zoomView(current, to.distance / from.distance, from.center, to.center));
  }

  function finishPointer(event: React.PointerEvent<HTMLDivElement>, cancelled: boolean) {
    const active = pointers.current;
    if (!active.delete(event.pointerId) || active.size) return;
    const interaction = gesture.current;
    gesture.current = null;
    setDragging(false);
    if (!interaction || interaction.moved || cancelled) {
      lastTap.current = null;
      return;
    }
    if (interaction.backdrop) {
      onClose();
      return;
    }
    const point = viewportPoint(event.currentTarget, event.clientX, event.clientY);
    const previous = lastTap.current;
    const time = event.timeStamp;
    if (previous?.type === event.pointerType && time - previous.time < 320
        && Math.hypot(point.x - previous.point.x, point.y - previous.point.y) < 24) {
      lastTap.current = null;
      updateView((current) => current.scale > 1.01 ? FIT_VIEW : zoomView(current, 2 / current.scale, point));
    } else {
      lastTap.current = {point, time, type: event.pointerType};
    }
  }

  function changeZoom(factor: number) {
    updateView((current) => zoomView(current, factor));
  }

  function keyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || !fitted.width) return;
    const movement = ARROW_MOVEMENT[event.key];
    if (movement) {
      const pixels = event.shiftKey ? 120 : 48;
      updateView((current) => ({...current, x: current.x + movement.x * pixels, y: current.y + movement.y * pixels}));
    } else if (event.key === '+' || event.key === '=') {
      changeZoom(ZOOM_STEP);
    } else if (event.key === '-') {
      changeZoom(1 / ZOOM_STEP);
    } else if (event.key === '0') {
      setView(FIT_VIEW);
    } else {
      return;
    }
    event.preventDefault();
  }

  const ready = fitted.width > 0 && !failed;
  const pannable = fitted.width * view.scale > viewport.width || fitted.height * view.scale > viewport.height;
  const percent = ready ? Math.max(1, Math.round(100 * view.scale * fitted.width / imageSize.width)) : null;

  return (
    <div className={styles.imagePreview} onKeyDown={keyDown}>
      <div className={styles.imageActions} role="group" aria-label="图片查看操作">
        <button type="button" aria-label="缩小" title="缩小（−）" disabled={!ready || view.scale <= MIN_SCALE} onClick={() => changeZoom(1 / ZOOM_STEP)}>−</button>
        <output className={styles.imageZoomLevel} aria-label="当前缩放" aria-live="off">{percent === null ? '–' : `${percent}%`}</output>
        <button type="button" aria-label="放大" title="放大（+）" disabled={!ready || view.scale >= MAX_SCALE} onClick={() => changeZoom(ZOOM_STEP)}>+</button>
        <button type="button" title="适应屏幕（0）" disabled={!ready} onClick={() => setView(FIT_VIEW)}>适应屏幕</button>
        <a href={src} target="_blank" rel="noreferrer" aria-label="查看原图">原图</a>
        <button type="button" aria-label="关闭预览" title="关闭预览（Esc）" onClick={onClose}>×</button>
      </div>
      <div
        ref={stage}
        className={styles.imageViewport}
        role="group"
        aria-label="图片预览区域"
        tabIndex={0}
        data-pannable={pannable}
        data-dragging={dragging}
        onPointerDown={pointerDown}
        onPointerMove={pointerMove}
        onPointerUp={(event) => finishPointer(event, false)}
        onPointerCancel={(event) => finishPointer(event, true)}
        onLostPointerCapture={(event) => finishPointer(event, true)}>
        {!ready && <span className={styles.imageStatus} role="status">{failed ? '图片暂时无法加载' : '正在加载图片…'}</span>}
        <img
          src={src}
          alt={alt}
          draggable={false}
          hidden={failed}
          onLoad={(event) => setImageSize({width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight})}
          onError={() => setFailed(true)}
          style={{
            width: fitted.width,
            height: fitted.height,
            transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.scale})`,
          }}
        />
      </div>
      <p className={styles.imageHint}>滚轮或双指缩放，拖动查看细节</p>
    </div>
  );
}
