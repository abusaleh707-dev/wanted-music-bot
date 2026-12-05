import { players, playerFor } from './player.js';
import { youtubeTrack } from './youtube.js';
export async function handleArabic(message) {
  if (!message.guild || message.author.bot) return;
  const text = message.content.trim();
  if (!/^(ش\s+.+|س|و|م|ك|ط|\+|-|ص\s+\d+)$/u.test(text)) return;
  const channel = message.member?.voice?.channel;
  const existing = players.get(message.guild.id);
  const reply = content => message.reply({content, allowedMentions:{parse:[],repliedUser:false}});
  if (!channel || (existing?.autoplayChannel && existing.autoplayChannel.id !== channel.id) || (existing?.connection && existing.connection.joinConfig.channelId !== channel.id)) return reply('ادخل الروم الصوتي الخاص بالبوت أول.');
  const player = playerFor(message.guild);
  if (text.startsWith('ش ')) {
    await reply('جاري البحث في يوتيوب...');
    try {
      const track = await youtubeTrack(text.slice(2));
      if (message.member?.voice?.channelId !== channel.id) return;
      player.textChannel = message.channel;
      await player.join(channel);
      const pos = player.enqueue(track);
      return reply(pos ? `انضافت للطابور: ${track.title}` : `جاري التشغيل: ${track.title}`);
    } catch (err) { return reply(err.message); }
  }
  if (text === 'س') return reply(player.skip() ? 'تم التخطي' : 'ما فيه أغنية');
  if (text === 'و') { player.stop(); return reply('تم الإيقاف'); }
  if (text === 'م') return reply(player.audio.pause() ? 'تم الإيقاف المؤقت' : 'ما فيه أغنية');
  if (text === 'ك') return reply(player.audio.unpause() ? 'تم الاستكمال' : 'ما فيه أغنية متوقفة');
  if (text === 'ط') return reply(player.queueText());
  player.volume = Math.max(0, Math.min(100, text === '+' ? player.volume+10 : text === '-' ? player.volume-10 : Number(text.slice(2))));
  return reply(`الصوت ${player.volume}% (يطبق على الأغنية القادمة)`);
}
