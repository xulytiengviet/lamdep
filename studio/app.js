const $ = (id) => document.getElementById(id);
const before = $("before"),
  after = $("after"),
  view = $("view"),
  save = $("save");
const status = $("status"),
  mode = $("mode"),
  power = $("power"),
  white = $("white");
let worker,
  filename,
  busy = false,
  pending = false,
  loaded = false,
  serial = 0,
  start;
function layout() {
  view.style.width =
    Math.min(
      $("stage").clientWidth - 54,
      (innerHeight * 0.73 * before.width) / before.height,
    ) + "px";
}
window.onresize = layout;
function fail(message) {
  busy = pending = false;
  worker?.terminate();
  worker = null;
  save.disabled = true;
  status.textContent = message;
}
function update(full = false) {
  $("p").value = power.value + "%";
  $("w").value = white.value + "%";
  if (!loaded) return;
  save.disabled = true;
  if (full) {
    worker?.terminate();
    worker = null;
    busy = pending = false;
  }
  if (busy) {
    pending = true;
    return;
  }
  busy = true;
  start = performance.now();
  status.textContent = worker ? "Đang điều chỉnh…" : "Đang đo sáng…";
  let image;
  if (!worker) {
    worker = new Worker("worker.js");
    worker.onerror = (e) => fail(e.message || "Lỗi xử lý ảnh");
    worker.onmessage = ({ data }) => {
      if (data.error)
        return fail("Kiểm tra kết nối rồi chọn lại ảnh. " + data.error);
      busy = false;
      if (pending) {
        pending = false;
        update();
        return;
      }
      after
        .getContext("2d")
        .putImageData(
          new ImageData(data.pixels, before.width, before.height),
          0,
          0,
        );
      save.disabled = false;
      status.textContent =
        before.width +
        " × " +
        before.height +
        " px · " +
        Math.round(performance.now() - start) +
        " ms · Mức sáng chuẩn " +
        data.ref +
        "/255";
    };
    image = before
      .getContext("2d")
      .getImageData(0, 0, before.width, before.height);
  }
  worker.postMessage(
    { image, mode: mode.value, power: power.value, white: white.value },
    image ? [image.data.buffer] : [],
  );
}
async function openPhoto(file) {
  if (!file) return;
  const id = ++serial;
  loaded = false;
  fail("Đang mở ảnh…");
  view.hidden = true;
  $("empty").hidden = false;
  try {
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 30000000
    )
      throw Error("Chọn JPG, PNG hoặc WebP tối đa 30 MB.");
    const bitmap = await createImageBitmap(file);
    if (id !== serial) {
      bitmap.close();
      return;
    }
    const scale = Math.min(
      1,
      4096 / Math.max(bitmap.width, bitmap.height),
      Math.sqrt(8000000 / (bitmap.width * bitmap.height)),
    );
    before.width = after.width = Math.max(1, Math.floor(bitmap.width * scale));
    before.height = after.height = Math.max(
      1,
      Math.floor(bitmap.height * scale),
    );
    const ctx = before.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, before.width, before.height);
    ctx.drawImage(bitmap, 0, 0, before.width, before.height);
    bitmap.close();
    filename = file.name.replace(/\.[^.]+$/, "") + "-clean.png";
    loaded = true;
    $("empty").hidden = true;
    view.hidden = false;
    layout();
    update(true);
  } catch (e) {
    if (id === serial) fail("Không mở được ảnh. " + e.message);
  }
}
$("choose").onclick = $("change").onclick = () => $("file").click();
$("file").onchange = (e) => {
  openPhoto(e.target.files[0]);
  e.target.value = "";
};
window.ondragover = (e) => e.preventDefault();
window.ondrop = (e) => {
  e.preventDefault();
  openPhoto(e.dataTransfer.files[0]);
};
window.onpaste = (e) => openPhoto(e.clipboardData.files[0]);
$("split").oninput = (e) =>
  view.style.setProperty("--cut", e.target.value + "%");
power.oninput = white.oninput = () => update();
mode.onchange = () => update(true);
$("reset").onclick = () => {
  power.value = 100;
  white.value = 75;
  update();
};
save.onclick = () => {
  const a = document.createElement("a");
  a.download = filename;
  after.toBlob((blob) => {
    if (!blob) {
      status.textContent = "Không xuất được PNG";
      return;
    }
    a.href = URL.createObjectURL(blob);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  });
};
update();
