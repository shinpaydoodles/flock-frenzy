import "./style.css";
if (location.hash.startsWith("#phone=")) {
  void import("./phone.ts").then((module) => module.sender());
} else {
  void import("./main.ts");
}
