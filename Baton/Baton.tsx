import { ApplicationStreamingStore, MediaEngineStore, ReactDOM, useEffect, useRef, useState } from "@webpack/common";
import type { CSSProperties } from "react";

import { DogLayout, getDogMute, getDogSharing, SIZE, startDog } from "./motion";
import { spriteSheet } from "./spriteSheet";

const HEARTS = [
    { offset: -9, size: 13, drift: -17 },
    { offset: 0, size: 21, drift: 2 },
    { offset: 9, size: 15, drift: 16 },
];

interface Heart {
    id: number;
    x: number;
    y: number;
    size: number;
    drift: number;
}

export function Baton() {
    const canvas = useRef<HTMLCanvasElement>(null);
    const motion = useRef<ReturnType<typeof startDog>>(undefined);
    const heartId = useRef(0);
    const [layout, setLayout] = useState<DogLayout>();
    const [hearts, setHearts] = useState<Heart[]>([]);

    useEffect(() => {
        if (!canvas.current) return;
        const controller = startDog(
            canvas.current,
            () => getDogMute(MediaEngineStore),
            () => getDogSharing(ApplicationStreamingStore, MediaEngineStore),
            spriteSheet,
            setLayout,
            (x, y) => {
                const batch = HEARTS.map(({ offset, size, drift }) => ({
                    id: heartId.current++,
                    x: x + offset,
                    y: y - 13,
                    size,
                    drift,
                }));
                setHearts(current => [...current, ...batch]);
            },
        );
        motion.current = controller;
        return () => {
            controller?.stop();
            motion.current = undefined;
        };
    }, []);

    if (!document.body) return null;
    return ReactDOM.createPortal(
        <>
            <canvas
                ref={canvas}
                className="vc-baton-canvas"
                aria-hidden
                style={layout ? { transform: `translate(${layout.x - SIZE / 2}px, ${layout.y - SIZE / 2}px)` } : { visibility: "hidden" }}
            />
            {layout && (
                <button
                    type="button"
                    className="vc-baton-pet"
                    aria-label="Погладить Батона"
                    style={{
                        height: layout.buttonHeight,
                        transform: `translate(${layout.x - 23}px, ${layout.y + 25 - layout.buttonHeight - layout.lift}px)`,
                    }}
                    onClick={() => motion.current?.tapDog()}
                    onPointerDown={event => {
                        if (event.button !== 0) return;
                        event.currentTarget.setPointerCapture(event.pointerId);
                        motion.current?.holdDog(event.pointerId);
                    }}
                    onPointerUp={event => motion.current?.releaseDog(event.pointerId)}
                    onPointerCancel={event => motion.current?.releaseDog(event.pointerId)}
                    onLostPointerCapture={event => motion.current?.releaseDog(event.pointerId)}
                    onContextMenu={event => event.preventDefault()}
                />
            )}
            {hearts.map(heart => (
                <span
                    key={heart.id}
                    className="vc-baton-heart"
                    aria-hidden
                    style={{
                        left: heart.x,
                        top: heart.y,
                        fontSize: heart.size,
                        animationDuration: `${740 + heart.size * 5}ms`,
                        "--vc-baton-drift": `${heart.drift}px`,
                    } as CSSProperties}
                    onAnimationEnd={() => setHearts(current => current.filter(item => item.id !== heart.id))}
                >
                    ♥
                </span>
            ))}
        </>,
        document.body,
    );
}
