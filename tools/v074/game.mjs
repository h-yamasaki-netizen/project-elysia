// Keep the production model in place. Sample the actual game after input.
import {browser,open} from '../../check.mjs';
import assert from 'node:assert/strict';
const p=await open(false);
try{
  const sample=async(count,expect,shot)=>{
    const result=await p.evaluate(({count,shot})=>{
      const {game:g,rendering:r}=window;
      for(let i=0;i<count;i++)g.step(1/60);
      window.update();if(shot)r.render();
      return {mode:g.player.poseSource(),p:g.p.toArray(),time:g.c.elapsed,dodge:g.c.dodge};
    },{count,shot});
    console.log('game',expect,result);
    assert.equal(result.mode,expect);
    if(shot)await p.screenshot({path:'docs/v074/game-'+expect+'.jpg',quality:92});
  };
  await sample(8,'idle');
  await p.keyboard.down('w');await sample(18,'run',true);
  await p.keyboard.up('w');await sample(19,'idle');
  await p.keyboard.press('Shift');await sample(7,'dodge',true);
  await sample(21,'idle');
  await p.mouse.click(360,270);await sample(14,'strike',true);
  await p.keyboard.down('d');await sample(40,'run');
  await p.keyboard.up('d');
}finally{await browser.close()}
