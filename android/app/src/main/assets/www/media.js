/* GymDay 1.66 · the pictures and animations of the exercises (media.js). Every library exercise has GymDay's own animation, drawn by the
   phone, and a picture of it (moves166.js, which gives list, video, player and has their answers). Here: the pictures of the muscle
   parts, img/body/p_<part>.webp, drawn from the same body as the figure (body.js); the part names are those of exparts.js, and bodyFront,
   bodyBack. Before 1.66 the exercises had ChatGPT's clips and pictures (media/s, v, p, f); none of them is in the app any more. */
window.GDMedia = (() => {
  const P = new Set(["abductors","absLower","absUpper","adductors","bicepsLong","bicepsShort","bodyBack","bodyFront","brachialis","brachiorad","foreExt","foreFlex","frontDelt","gastroLat","gastroMed","gluteMain","gluteSide","hamsInner","hamsOuter","hipFlexors","latsLower","latsUpper","lowerBack","lowerChest","lowerTraps","midChest","midTraps","neck","obliques","rearDelt","rectusFem","rhomboids","rotatorCuff","serratus","sideDelt","soleus","teres","tibialis","tricepsLat","tricepsLong","tricepsMed","upperChest","upperTraps","vastusLat","vastusMed"]);
  const none = () => '', no = () => false;
  return { list: none, video: none, hold: none, part: k => (P.has(k) ? 'img/body/p_' + k + '.webp' : ''), player: () => null, has: no, isHold: no, once: no, playing: () => 0, live: () => 0, counts: { parts: P.size } };
})();
