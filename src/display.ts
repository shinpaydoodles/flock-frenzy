type Display = Screen & { label?: string; isInternal?: boolean };
type Details = { screens: Display[]; currentScreen: Display };
const root = document.documentElement;
let displays: Display[] = [];
function restoreLabel() {
  const button = document.querySelector<HTMLButtonElement>("#maximize");
  if (!button) return;
  const active =
    !!document.fullscreenElement || root.classList.contains("expanded");
  button.setAttribute("aria-pressed", String(active));
  button.innerHTML = active
    ? "⛶ <span>Restore</span>"
    : "⛶ <span>Maximize</span>";
  button.title = active ? "Restore game size" : "Maximize game";
  button.setAttribute("aria-label", button.title);
}
export async function maximize(screen?: Display) {
  if (
    !screen &&
    (document.fullscreenElement || root.classList.contains("expanded"))
  ) {
    if (document.fullscreenElement) await document.exitFullscreen();
    root.classList.remove("expanded");
  } else {
    try {
      await root.requestFullscreen(
        screen ? ({ screen } as FullscreenOptions) : { navigationUI: "hide" },
      );
    } catch {
      root.classList.add("expanded");
    }
  }
  restoreLabel();
}
export function setupDisplay(modal: (title: string, body: string) => void) {
  const dialog = document.querySelector<HTMLDialogElement>("#dialog")!;
  const buttons =
    '<button data-display="find">Find displays</button> <button class="primary" data-display="current">Maximize here</button>';
  const guide =
    "<p>Connect the HDMI cable. On Windows, press <kbd>Win</kbd> + <kbd>P</kbd> and choose <b>Duplicate</b>, then maximize here. In Extend mode, choose the TV below or move this window onto it first.</p>";
  document.querySelector("#display")!.addEventListener("click", () => {
    modal(
      "Display",
      '<div class="actions"><button id="maximize">Maximize</button><button id="present">Present to TV</button></div>',
    );
    restoreLabel();
  });
  dialog.addEventListener("click", async (e) => {
    const button = (e.target as HTMLElement).closest("button");
    if (button?.id === "maximize") {
      dialog.close();
      await maximize();
      return;
    }
    if (button?.id === "present") {
      modal("Present to TV", guide + buttons);
      return;
    }
    const action = (e.target as HTMLElement).closest<HTMLElement>(
      "[data-display]",
    )?.dataset.display;
    if (action === "find") {
      const service = window as Window & {
        getScreenDetails?: () => Promise<Details>;
      };
      try {
        if (!service.getScreenDetails) throw Error();
        displays = (await service.getScreenDetails()).screens;
        if (!dialog.open) return;
        modal(
          "Choose a display",
          guide +
            displays
              .map((s, i) => '<button data-display="' + i + '"></button>')
              .join(""),
        );
        dialog
          .querySelectorAll<HTMLElement>("[data-display]")
          .forEach(
            (b, i) =>
              (b.textContent = displays[i].label || "Display " + (i + 1)),
          );
      } catch {
        if (dialog.open)
          modal(
            "Present to TV",
            guide +
              '<p>This browser could not list the displays. Move the game to your TV or use Duplicate.</p><button class="primary" data-display="current">Maximize here</button>',
          );
      }
    } else if (action !== undefined) {
      dialog.close();
      if (
        action !== "current" ||
        (!document.fullscreenElement && !root.classList.contains("expanded"))
      )
        await maximize(
          action === "current" ? undefined : displays[Number(action)],
        );
    }
  });
  document.addEventListener("fullscreenchange", restoreLabel);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && root.classList.contains("expanded")) {
      root.classList.remove("expanded");
      restoreLabel();
    }
  });
  restoreLabel();
}
