// Tempelan dari Microsoft Word: daftar datang sebagai paragraf "MsoListParagraph" berawalan simbol/nomor.
// Ubah menjadi <ul>/<ol> asli; gaya Word lain dibuang oleh skema editor. Berjalan di browser.
const MARKER = /^\s*([•·o§▪‣–-]|\(?\d{1,3}[.)]|\(?[a-zA-Z][.)]|\(?[ivxIVX]{1,4}[.)])[\s ]+/;

export function cleanWordHtml(html: string): string {
  if (!/mso-|class="?Mso/i.test(html)) return html;
  const doc = new DOMParser().parseFromString(html, "text/html");
  let list: HTMLElement | null = null;
  for (const el of Array.from(doc.body.querySelectorAll("p"))) {
    const isItem = /mso-list:\s*l\d/i.test(el.getAttribute("style") ?? "") || /MsoList/i.test(el.className);
    const marker = isItem ? MARKER.exec(el.textContent ?? "") : null;
    if (!marker) { list = null; continue; }
    const tag = /\d|^\(?[a-zA-Z]{1,4}[.)]/.test(marker[1]!) && marker[1] !== "o" ? "ol" : "ul";
    if (!list || list.tagName.toLowerCase() !== tag || el.previousElementSibling !== list) {
      list = doc.createElement(tag);
      el.before(list);
    }
    // Buang penanda teks (di Word berada dalam span tersendiri)
    let left = marker[0].length;
    const walker = doc.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n && left > 0; n = walker.nextNode()) {
      const text = n.textContent ?? "";
      n.textContent = text.slice(left);
      left -= Math.min(left, text.length);
    }
    const li = doc.createElement("li");
    li.innerHTML = `<p>${el.innerHTML.trim()}</p>`;
    list.appendChild(li);
    el.remove();
  }
  return doc.body.innerHTML;
}
