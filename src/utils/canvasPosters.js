function loadImage(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image(); img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img); img.onerror = () => resolve(null); img.src = src;
  });
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function triggerDownload(canvas, filename) { const link = document.createElement('a'); link.download = filename; link.href = canvas.toDataURL('image/png'); link.click(); }

export async function downloadPlayerIdCard(player, tournament, team = null) {
  const canvas = document.createElement('canvas'); canvas.width = 900; canvas.height = 1200;
  const ctx = canvas.getContext('2d'); const accent = tournament.theme_seed_hex || '#0B57D0';
  const grad = ctx.createLinearGradient(0, 0, 900, 1200); grad.addColorStop(0, '#0B1220'); grad.addColorStop(1, '#162238');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 900, 1200);
  ctx.fillStyle = accent; roundRect(ctx, 40, 40, 820, 190, 36); ctx.fill();
  ctx.fillStyle = '#FFFFFF'; ctx.font = '800 42px system-ui, sans-serif'; ctx.fillText(tournament.name.slice(0, 30), 80, 120);
  ctx.font = '700 24px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.86)'; ctx.fillText(`OFFICIAL REGISTERED PLAYER PASS • ${tournament.season || ''}`, 80, 170);

  ctx.save(); ctx.beginPath(); ctx.arc(450, 420, 155, 0, Math.PI * 2); ctx.fillStyle = '#1E293B'; ctx.fill(); ctx.lineWidth = 10; ctx.strokeStyle = accent; ctx.stroke(); ctx.clip();
  const img = await loadImage(player.avatar_url);
  if (img) ctx.drawImage(img, 295, 265, 310, 310);
  else { ctx.fillStyle = '#E2E8F0'; ctx.font = '900 110px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText((player.full_name || 'P').slice(0, 2).toUpperCase(), 450, 458); }
  ctx.restore();

  ctx.textAlign = 'center'; ctx.fillStyle = '#FFFFFF'; ctx.font = '900 54px system-ui, sans-serif'; ctx.fillText(player.full_name || 'Player', 450, 650);
  ctx.fillStyle = '#38BDF8'; ctx.font = '800 30px system-ui, sans-serif'; ctx.fillText(`${player.primary_role} • ${player.public_code || 'CP-ID'}`, 450, 706);
  ctx.fillStyle = 'rgba(255,255,255,0.06)'; roundRect(ctx, 64, 755, 772, 290, 30); ctx.fill();

  ctx.textAlign = 'left';
  [['BATTING STYLE', player.batting_style || 'Right-Hand Bat'], ['BOWLING STYLE', player.bowling_style || 'Right-Arm Medium'], ['CITY / AREA', player.city || tournament.location || '-'], ['FRANCHISE', team ? `${team.name} (${team.short_code})` : 'AUCTION POOL']].forEach(([k, v], i) => {
    const y = 820 + i * 62;
    ctx.fillStyle = '#94A3B8'; ctx.font = '700 22px system-ui, sans-serif'; ctx.fillText(k, 108, y);
    ctx.fillStyle = '#F8FAFC'; ctx.font = '800 26px system-ui, sans-serif'; ctx.fillText(String(v), 390, y);
  });
  ctx.textAlign = 'center'; ctx.fillStyle = '#94A3B8'; ctx.font = '600 20px system-ui, sans-serif'; ctx.fillText('Generated locally by CricPulse OS', 450, 1135);
  triggerDownload(canvas, `ID_${(player.full_name || 'player').replace(/\s+/g, '_')}.png`);
}

export async function downloadSoldPoster(player, team, soldPrice, tournament) {
  const canvas = document.createElement('canvas'); canvas.width = 1080; canvas.height = 1080;
  const ctx = canvas.getContext('2d'); const teamColor = team?.primary_color || tournament.theme_seed_hex || '#0B57D0';
  const grad = ctx.createLinearGradient(0, 0, 1080, 1080); grad.addColorStop(0, '#090D16'); grad.addColorStop(1, teamColor);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 1080, 1080);
  ctx.fillStyle = '#22C55E'; roundRect(ctx, 340, 56, 400, 90, 45); ctx.fill();
  ctx.textAlign = 'center'; ctx.fillStyle = '#052E16'; ctx.font = '900 50px system-ui, sans-serif'; ctx.fillText('SOLD!', 540, 118);

  ctx.save(); ctx.beginPath(); ctx.arc(540, 355, 160, 0, Math.PI * 2); ctx.fillStyle = '#0F172A'; ctx.fill(); ctx.lineWidth = 12; ctx.strokeStyle = '#FFFFFF'; ctx.stroke(); ctx.clip();
  const img = await loadImage(player.avatar_url);
  if (img) ctx.drawImage(img, 380, 195, 320, 320);
  else { ctx.fillStyle = '#FFFFFF'; ctx.font = '900 110px system-ui, sans-serif'; ctx.fillText((player.full_name || 'P').slice(0, 2).toUpperCase(), 540, 392); }
  ctx.restore();

  ctx.fillStyle = '#FFFFFF'; ctx.font = '900 62px system-ui, sans-serif'; ctx.fillText(player.full_name || 'Player', 540, 595);
  ctx.fillStyle = 'rgba(255,255,255,0.88)'; ctx.font = '700 32px system-ui, sans-serif'; ctx.fillText(`${player.primary_role} • ${player.auction_set || 'Auction Pool'}`, 540, 650);
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; roundRect(ctx, 110, 700, 860, 220, 34); ctx.fill();
  ctx.fillStyle = '#FBBF24'; ctx.font = '900 72px system-ui, sans-serif'; ctx.fillText(`${Number(soldPrice || 0).toLocaleString('en-IN')} PTS`, 540, 800);
  ctx.fillStyle = '#FFFFFF'; ctx.font = '800 36px system-ui, sans-serif'; ctx.fillText(`ACQUIRED BY ${team?.name?.toUpperCase() || 'FRANCHISE'}`, 540, 872);
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = '700 24px system-ui, sans-serif'; ctx.fillText(`${tournament.name} • Virtual Points Auction`, 540, 1015);
  triggerDownload(canvas, `SOLD_${(player.full_name || 'player').replace(/\s+/g, '_')}.png`);
}
