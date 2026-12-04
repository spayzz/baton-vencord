const CELL = 80;
const COLUMNS = 8;
const SIZE = 60;
const FOLLOW_DISTANCE = 44;
const SPEED = 155;
const HOLD_TIME = 550;
const TAP_WINDOW = 1700;
const PET_REST = 3000;

// Clockwise from east, using the screen's downward-positive Y axis.
const RUN = [
    { poses: [24, 25, 26, 27, 28, 29, 30, 31], step: 7, mirror: false },
    { poses: [18, 22], step: 18, mirror: false },
    { poses: [19, 23], step: 18, mirror: false },
    { poses: [18, 22], step: 18, mirror: true },
    { poses: [32, 33, 34, 35, 36, 37, 38, 39], step: 7, mirror: false },
    { poses: [17, 21], step: 18, mirror: true },
    { poses: [16, 20], step: 18, mirror: false },
    { poses: [17, 21], step: 18, mirror: false },
];
const IDLE = [40, 40, 40, 41, 42, 43, 44, 45, 40, 40, 40, 40, 40];
const CURIOUS = [46, 47, 48, 49, 48, 47];
const JOY = [51, 52, 53];
const SLEEP = [54, 55, 56, 57, 56, 55];

function getRunDirection(dx: number, dy: number) {
    return (Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8;
}

type Reaction = "mute" | "unmute" | "share-start" | "share-stop";

export function startDog(readMute: () => boolean | undefined, readSharing: () => boolean | undefined, sheetUrl: string) {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) return;

    canvas.id = "baton-dog";
    canvas.setAttribute("aria-hidden", "true");
    Object.assign(canvas.style, {
        position: "fixed",
        top: "0",
        left: "0",
        width: SIZE + "px",
        height: SIZE + "px",
        pointerEvents: "none",
        zIndex: "2147483647",
    });
    const density = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = canvas.height = Math.round(SIZE * density);
    context.scale(canvas.width / SIZE, canvas.height / SIZE);

    const petButton = document.createElement("button");
    petButton.type = "button";
    petButton.setAttribute("aria-label", "Погладить Батона");
    Object.assign(petButton.style, {
        position: "fixed",
        top: "0",
        left: "0",
        width: "46px",
        height: "43px",
        padding: "0",
        border: "0",
        borderRadius: "50%",
        background: "transparent",
        cursor: "pointer",
        touchAction: "none",
        zIndex: canvas.style.zIndex,
    });
    document.body.append(canvas, petButton);

    const sheet = new Image();
    sheet.src = sheetUrl;
    let x = Math.min(52, innerWidth / 2);
    let y = Math.min(115, innerHeight / 2);
    let pointer: { x: number; y: number } | undefined;
    let distanceRun = 0;
    let stoppedAt = performance.now();
    let wasRunning = false;
    let muted: boolean | undefined;
    let sharing: boolean | undefined;
    let reaction: { kind: Reaction; at: number; duration: number } | undefined;
    let press: { id: number; at: number; rested: boolean } | undefined;
    let taps: number[] = [];
    let restUntil = 0;
    let happyUntil = 0;
    let previousTime = stoppedAt;
    let animation = 0;
    const hearts = new Set<HTMLElement>();

    function movePointer(event: PointerEvent) {
        pointer = { x: event.clientX, y: event.clientY };
    }

    function forgetPointer() {
        pointer = undefined;
        press = undefined;
    }

    function spawnHearts() {
        for (const [offset, size, drift] of [[-9, 13, -17], [0, 21, 2], [9, 15, 16]]) {
            const heart = document.createElement("span");
            heart.textContent = "♥";
            heart.setAttribute("aria-hidden", "true");
            Object.assign(heart.style, {
                position: "fixed",
                left: (x + offset) + "px",
                top: (y - 13) + "px",
                color: "#ff759e",
                font: size + "px/1 sans-serif",
                pointerEvents: "none",
                zIndex: canvas.style.zIndex,
            });
            document.body.append(heart);
            hearts.add(heart);
            const flight = heart.animate([
                { transform: "translate(-50%, 0) scale(.5)", opacity: 0.65 },
                { transform: "translate(" + drift / 2 + "px, -15px) scale(1.1)", opacity: 1, offset: 0.3 },
                { transform: "translate(" + drift + "px, -53px) scale(.83)", opacity: 0 },
            ], { duration: 740 + size * 5, easing: "ease-out" });
            flight.onfinish = () => {
                hearts.delete(heart);
                heart.remove();
            };
        }
    }

    function tapDog() {
        const now = performance.now();
        spawnHearts();
        if (now < restUntil) {
            restUntil = now + PET_REST;
            return;
        }
        happyUntil = now + 450;
        taps = taps.filter(at => now - at <= TAP_WINDOW);
        taps.push(now);
        if (taps.length >= 5) {
            restUntil = now + PET_REST;
            taps = [];
        }
    }

    function holdDog(event: PointerEvent) {
        if (event.button !== 0 || press) return;
        press = { id: event.pointerId, at: performance.now(), rested: false };
        petButton.setPointerCapture(event.pointerId);
    }

    function releaseDog(event: PointerEvent) {
        if (press?.id === event.pointerId) press = undefined;
    }

    function disablePetMenu(event: MouseEvent) {
        event.preventDefault();
    }

    function paint(frame: number, lift: number, stretch: number, mirror: boolean, tear: number) {
        if (!sheet.complete || !sheet.naturalWidth) return;
        const ctx = context!;
        ctx.clearRect(0, 0, SIZE, SIZE);
        ctx.beginPath();
        ctx.ellipse(30, 55.5, 18 - lift * 0.6, 2.5, 0, 0, 2 * Math.PI);
        ctx.fillStyle = "rgba(0, 0, 0, " + (0.28 - lift * 0.022) + ")";
        ctx.fill();

        ctx.save();
        ctx.translate(30, 55.5 - lift);
        ctx.scale((mirror ? -1 : 1) * (2 - stretch), stretch);
        ctx.drawImage(sheet, (frame % COLUMNS) * CELL, Math.floor(frame / COLUMNS) * CELL, CELL, CELL,
            -30, -55.5, SIZE, SIZE);
        ctx.restore();

        if (tear > 0) {
            ctx.beginPath();
            ctx.ellipse(26, 47 + tear * 6, 1.35, 2.1, 0.12, 0, 2 * Math.PI);
            ctx.fillStyle = "rgba(132, 214, 255, " + (1 - tear * 0.75) + ")";
            ctx.fill();
        }
    }

    function tick(now: number) {
        const dt = Math.min((now - previousTime) / 1000, 0.04);
        previousTime = now;
        const nextMuted = readMute();
        if (nextMuted !== undefined && nextMuted !== muted) {
            if (muted !== undefined) {
                reaction = { kind: nextMuted ? "mute" : "unmute", at: now, duration: nextMuted ? 1150 : 740 };
            }
            muted = nextMuted;
        }

        const nextSharing = readSharing();
        if (nextSharing !== undefined && nextSharing !== sharing) {
            if (sharing !== undefined) {
                reaction = { kind: nextSharing ? "share-start" : "share-stop", at: now, duration: nextSharing ? 1050 : 1650 };
            }
            sharing = nextSharing;
        }
        if (reaction && now - reaction.at >= reaction.duration) reaction = undefined;

        if (press && now - press.at >= HOLD_TIME) {
            if (!press.rested) {
                press.rested = true;
                taps = [];
                spawnHearts();
            }
            restUntil = now + PET_REST;
        }

        const dx = pointer ? pointer.x - x : 0;
        const dy = pointer ? pointer.y - y : 0;
        const distance = Math.hypot(dx, dy);
        const resting = now < restUntil;
        const pausing = Boolean(reaction || press || resting || now < happyUntil);
        const running = !pausing && distance > FOLLOW_DISTANCE + (wasRunning ? 0 : 9);
        if (running) {
            if (!wasRunning) distanceRun = 0;
            const step = Math.min(SPEED * dt, distance - FOLLOW_DISTANCE);
            x += (dx / distance) * step;
            y += (dy / distance) * step;
            distanceRun += step;
        } else if (wasRunning || pausing) {
            stoppedAt = now;
        }
        wasRunning = running;

        const marginX = Math.min(SIZE / 2, innerWidth / 2);
        const marginY = Math.min(SIZE / 2, innerHeight / 2);
        x = Math.max(marginX, Math.min(innerWidth - marginX, x));
        y = Math.max(marginY, Math.min(innerHeight - marginY, y));
        canvas.style.transform = "translate(" + (x - SIZE / 2) + "px, " + (y - SIZE / 2) + "px)";
        let pose = 6;
        let lift = 0;
        let stretch = 1;
        let mirror = false;
        let tear = 0;
        const idle = now - stoppedAt;
        if (running) {
            const gait = RUN[getRunDirection(dx, dy)];
            const phase = distanceRun / gait.step;
            pose = gait.poses[Math.floor(phase) % gait.poses.length];
            mirror = gait.mirror;
        } else if (reaction?.kind === "share-start") {
            const elapsed = now - reaction.at;
            const jump = Math.max(0, (elapsed - 210) / 550);
            pose = elapsed < 210 ? 14 : jump < 1 ? 11 : JOY[Math.floor(elapsed / 90) % JOY.length];
            lift = jump < 1 ? Math.sin(jump * Math.PI) * 10 : 0;
        } else if (reaction?.kind === "share-stop") {
            pose = now - reaction.at < 600 ? 12 : 7;
        } else if (resting) {
            pose = 7;
            stretch = 1 + Math.sin(now / 460) * 0.02;
        } else if (reaction?.kind === "unmute") {
            const progress = (now - reaction.at) / reaction.duration;
            pose = progress < 0.62 ? 11 : 15;
            lift = progress < 0.62 ? Math.sin(progress / 0.62 * Math.PI) * 9 : 0;
        } else if (now < happyUntil) {
            pose = JOY[Math.floor((450 + now - happyUntil) / 130) % JOY.length];
        } else if (muted) {
            pose = 7;
            stretch = 0.97 + Math.sin(now / 360) * 0.018;
            tear = (now % 1300) / 1300;
        } else if (idle >= 12400) {
            pose = SLEEP[Math.floor((idle - 12400) / 420) % SLEEP.length];
            stretch = 1 + Math.sin(now / 525) * 0.015;
        } else if (idle >= 11700) {
            pose = 12;
        } else if (idle >= 7100 && idle < 8500) {
            pose = CURIOUS[Math.floor((idle - 7100) / 160) % CURIOUS.length];
        } else if (idle >= 4000 && idle < 4850) {
            pose = Math.floor((idle - 4000) / 155) % 2 ? 6 : 10;
        } else {
            pose = IDLE[Math.floor(idle / 275) % IDLE.length];
        }
        const buttonHeight = pose === 7 || pose >= 54 ? 30 : 43;
        petButton.style.height = buttonHeight + "px";
        petButton.style.transform = "translate(" + (x - 23) + "px, " + (y + 25 - buttonHeight - lift) + "px)";
        paint(pose, lift, stretch, mirror, tear);
        animation = requestAnimationFrame(tick);
    }

    window.addEventListener("pointermove", movePointer, { passive: true });
    document.documentElement.addEventListener("pointerleave", forgetPointer);
    window.addEventListener("blur", forgetPointer);
    petButton.addEventListener("click", tapDog);
    petButton.addEventListener("pointerdown", holdDog);
    petButton.addEventListener("pointerup", releaseDog);
    petButton.addEventListener("pointercancel", releaseDog);
    petButton.addEventListener("lostpointercapture", releaseDog);
    petButton.addEventListener("contextmenu", disablePetMenu);
    animation = requestAnimationFrame(tick);
    return () => {
        cancelAnimationFrame(animation);
        window.removeEventListener("pointermove", movePointer);
        document.documentElement.removeEventListener("pointerleave", forgetPointer);
        window.removeEventListener("blur", forgetPointer);
        canvas.remove();
        petButton.remove();
        for (const heart of hearts) heart.remove();
        hearts.clear();
    };
}

export function getDogMute(store?: { isSelfMute?(): boolean; getSelfMute?(): boolean }) {
    return store?.isSelfMute?.() ?? store?.getSelfMute?.();
}

export function getDogSharing(
    streams?: { getCurrentUserActiveStream?(): object | null },
    media?: { isScreenSharing?(): boolean },
) {
    const current = streams?.getCurrentUserActiveStream?.();
    return current === undefined ? media?.isScreenSharing?.() : current !== null;
}
