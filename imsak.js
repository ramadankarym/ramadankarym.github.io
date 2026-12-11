/* الإمساك: قيمة واحدة مشتركة بين الصفحة الرئيسية وصفحة الإمساكية.
   ما بنحسبهاش وما بنخمّنهاش: القيمة بتتحدد ليلة الرؤية بنفس رقم الإمساكية الرسمية،
   وتتكتب هنا مرة واحدة، والصفحتين يقرأوا منها نفس الرقم.
   minutesBeforeFajr: null معناها لسه ما اتحددتش، فما فيش رقم يتعرض في أي مكان.
   بعد التحديد تتكتب القيمة بالدقايق قبل الفجر، مثال: minutesBeforeFajr: 10 */
window.RK_IMSAK = {
  minutesBeforeFajr: null,
  // لحظة الإمساك من وقت الفجر، أو null لو القيمة لسه ما اتحددتش
  at: function (fajr) {
    var m = this.minutesBeforeFajr;
    if (!fajr || typeof m !== 'number' || !isFinite(m) || m < 0) return null;
    return new Date(fajr.getTime() - m * 60000);
  }
};
