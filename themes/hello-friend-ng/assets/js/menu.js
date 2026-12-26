// Mobile menu: the CSS hides it on phones unless it has .open
const menuTrigger = document.querySelector(".menu-trigger");
const menu = document.querySelector(".menu");

menuTrigger?.addEventListener("click", () => {
  menuTrigger.setAttribute("aria-expanded", menu.classList.toggle("open"));
});

function closeMenu() {
  menu.classList.remove("open");
  menuTrigger.setAttribute("aria-expanded", "false");
}

document.addEventListener("keydown", event => {
  if (event.key === "Escape" && menu?.classList.contains("open")) {
    closeMenu();
    menuTrigger.focus();
  }
});
for (const type of ["click", "focusin"]) {
  document.addEventListener(type, event => {
    if (menu?.classList.contains("open") && !event.target.closest(".menu, .menu-trigger")) closeMenu();
  });
}
