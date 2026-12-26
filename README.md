# Bubbly

A GeaStack app for the Waveshare ESP32-S3 Touch AMOLED 2.06.

After startup, wait for “Blow gently toward the wand.” Blow toward the wand on
the right side of the board to inflate the soap film. Stronger blows grow the
bubble faster. Stop blowing to release it, then tap it to pop it.

Microphone samples are processed on the device in 20 ms blocks and discarded.

## Build and flash

```sh
npm run check
npx gea build --board amoled
npx gea flash --board amoled --monitor
```

If the `amoled` board alias is missing, register the board over USB with
`npx gea setup --board amoled`.
