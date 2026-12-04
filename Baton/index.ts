import definePlugin from "@utils/types";
import { ApplicationStreamingStore, MediaEngineStore } from "@webpack/common";

import { getDogMute, getDogSharing, startDog } from "./motion";
import { spriteSheet } from "./spriteSheet";

let stopBaton: (() => void) | undefined;

export default definePlugin({
    name: "Baton",
    description: "Батон бегает за курсором, реагирует на микрофон и демонстрацию экрана и любит, когда его гладят.",
    authors: [{ name: "Baton", id: 0n }],
    tags: ["Fun", "Appearance"],

    start() {
        stopBaton?.();
        stopBaton = startDog(
            () => getDogMute(MediaEngineStore),
            () => getDogSharing(ApplicationStreamingStore, MediaEngineStore),
            spriteSheet,
        );
    },

    stop() {
        stopBaton?.();
        stopBaton = undefined;
    },
});
