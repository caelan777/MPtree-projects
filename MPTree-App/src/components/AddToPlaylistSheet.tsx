import type { ComponentProps } from "react";
import type { T } from "../themes";
import { t, tn } from "../i18n";
import { CardSheet } from "./CardSheet";
import { PlaylistTicks } from "./PlaylistTicks";
import { wideBtn } from "./cardStyles";

// Several songs into playlists, from the selection. One song has the same list
// inside its own menu (SongMenuSheet).

export function AddToPlaylistSheet({ onClose, T, ...ticks }: Omit<ComponentProps<typeof PlaylistTicks>, "T"> & { onClose: () => void; T: T }) {
  return (
    <CardSheet title={tn(ticks.ids.length, "Add {n} song", "Add {n} songs")} sub={t("Tick every playlist they belong in")}
      onClose={onClose} onBeside={onClose} T={T}
      foot={<button onClick={onClose} style={wideBtn(T)}>{t("Done")}</button>}>
      <PlaylistTicks {...ticks} T={T} />
    </CardSheet>
  );
}
