const slider = document.querySelector("#slider");
function compare() {
  document
    .querySelector("#frame")
    .style.setProperty("--cut", slider.value + "%");
}
slider.oninput = compare;
compare();
for (const button of document.querySelectorAll("[data-photo]")) {
  button.onclick = () => {
    const type = button.dataset.photo;
    document.querySelector("#original").src = "samples/" + type + "_input.jpg";
    document.querySelector("#result").src = "web/" + type + ".webp";
    for (const el of document.querySelectorAll("[data-photo]"))
      el.setAttribute("aria-pressed", String(el === button));
    slider.value = 42;
    compare();
  };
}
const full = document.querySelector("#full");
full.onclick = async () => {
  const label = full.querySelector("strong");
  full.disabled = true;
  try {
    const parts = [];
    for (let i = 0; i < 3; i++) {
      label.textContent = "Đang tải " + (i + 1) + "/3…";
      const response = await fetch("web/lamdep.part0" + i);
      if (!response.ok) throw Error("download");
      parts.push(await response.arrayBuffer());
    }
    const zip = new Blob(parts, { type: "application/zip" });
    const digest = await crypto.subtle.digest(
      "SHA-256",
      await zip.arrayBuffer(),
    );
    const hash = Array.from(new Uint8Array(digest), (n) =>
      n.toString(16).padStart(2, "0"),
    ).join("");
    if (
      hash !==
      "a35f1f83b84001062a65937692d05e3d4ec3fd718fce3cd9bd36be854c6d7a05"
    )
      throw Error("checksum");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(zip);
    link.download = "lamdep.zip";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    label.textContent = "↓　Tải lại bản đầy đủ";
  } catch {
    label.textContent = "Tải chưa thành công · Thử lại";
  } finally {
    full.disabled = false;
  }
};
