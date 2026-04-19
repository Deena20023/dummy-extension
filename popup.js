pdfjsLib.GlobalWorkerOptions.workerSrc =
  chrome.runtime.getURL("lib/pdf.worker.min.js");

const $ = id => document.getElementById(id);

window.onload = () => {
  chrome.storage.local.get(["resumeName"], res => {
    $("fileName").innerText = res?.resumeName || "";
    $("status").innerText = res?.resumeName ? "Resume loaded" : "No resume uploaded";
  });
};

$("uploadBox").onclick = () => $("resumeUpload").click();

$("resumeUpload").addEventListener("change", e => {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();

  if (file.type === "text/plain") {
    reader.onload = ev => saveResume(ev.target.result, file.name);
    reader.readAsText(file);
  } else if (file.type === "application/pdf") {
    reader.onload = async ev => {
      const text = await extractPDFText(ev.target.result);
      saveResume(text, file.name);
    };
    reader.readAsArrayBuffer(file);
  }
});

async function extractPDFText(arrayBuffer) {
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  let text = "";
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    text += content.items.map(item => item.str).join(" ") + "\n";
  }
  return text;
}

function saveResume(text, fileName) {
  chrome.storage.local.set({ resumeText: text, resumeName: fileName }, () => {
    $("fileName").innerText = fileName;
    $("status").innerText = "Resume loaded";
  });
}

$("clearResume").onclick = () => {
  chrome.storage.local.remove(["resumeText", "resumeName"], () => {
    $("fileName").innerText = "";
    $("status").innerText = "Resume cleared";
  });
};

$("open").addEventListener("click", async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  chrome.scripting.executeScript({
    target: { tabId: tab.id },
    function: () => window.createSidebar?.()
  });
});
