import "./style.css";

import { addServerListElement, removeServerListElement, ServerListRenderPosition } from "@api/ServerList";
import definePlugin, { StartAt } from "@utils/types";

import { Baton } from "./Baton";

export default definePlugin({
    name: "Baton",
    description: "Батон бегает за курсором, реагирует на микрофон и демонстрацию экрана и любит, когда его гладят.",
    authors: [{ name: "Baton", id: 0n }],
    tags: ["Fun", "Appearance"],
    dependencies: ["ServerListAPI"],
    requiresRestart: true,
    startAt: StartAt.Init,

    start() {
        addServerListElement(ServerListRenderPosition.Above, Baton);
    },

    stop() {
        removeServerListElement(ServerListRenderPosition.Above, Baton);
    },
});
