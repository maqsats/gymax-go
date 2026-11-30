Redirect page for the Gymax training plan. It builds the app and web links itself from simple parameters, so no arbitrary URL can be passed in:

- `?y=<YouTube id>&t=<seconds>` (add `&s=1` for Shorts) opens `youtube://`
- `?ig=<reel code>` opens `instagram://media?id=`
- `?tg=<post>` opens `tg://resolve?domain=AlexeyTrainer&post=`
