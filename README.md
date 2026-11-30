# Spooder-MediaPlayer

A [Spooder](https://github.com/GreySole/Spooder) plugin that plays sounds, images, videos and Twitch clips on an overlay. Fire it from a node in the event editor or over OSC.

## Install

Install it from the Plugin Store in Spooder's Web UI, then add the **media_player** plugin as a layer in your overlay layout.

Put your own files in the plugin's asset folders (`sound`, `image`, `video`); they are not part of this repo.

## Direct Twitch clip playback

Your own channel's clips play as plain video through Twitch's official download API. That needs the broadcaster account authorized with `channel:manage:clips`. The rest of this section is about other channels' clips.

Twitch's embed can stop at a content warning or wait for its play button. The **Direct Twitch Clip Playback** setting, off by default, plays the clip as plain video instead. It uses the private API behind Twitch's own web player: it may be against Twitch's terms, it can break without notice, and it shows clips without Twitch's content warnings. If a lookup fails, the embed is used.
