document.getElementById("ask")!.onclick = async () => {
  const msg = document.getElementById("msg")!;
  try {
    (await navigator.mediaDevices.getUserMedia({ audio: true })).getTracks().forEach((t) => t.stop());
    msg.textContent = "İzin verildi. Bu sekmeyi kapatıp panelde “Başlat”a basabilirsiniz.";
  } catch {
    msg.textContent = "İzin verilmedi. Adres çubuğundaki mikrofon simgesinden izni açıp yeniden deneyin.";
  }
};
