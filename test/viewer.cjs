// Run with the viewer served at localhost:8862 or set VIEWER_URL.
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
const url=process.env.VIEWER_URL||'http://127.0.0.1:8862/';
const web=process.argv.includes('--webkit');

async function run(){
  const browser=await (web?webkit:chromium).launch(web?{}:{channel:'chrome',args:['--enable-gpu']});
  const errors=[];
  async function page(mobile=false,forceFallback=false,reduced=true){
    const p=await browser.newPage({
      viewport:mobile?{width:390,height:844}:{width:1280,height:800},
      reducedMotion:reduced?'reduce':'no-preference',
      deviceScaleFactor:1,hasTouch:mobile,isMobile:mobile
    });
    p.setDefaultTimeout(9500);
    p.on('pageerror',e=>errors.push(e.message));
    p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
    if(forceFallback)await p.addInitScript(()=>{HTMLCanvasElement.prototype.getContext=()=>null});
    await p.goto(url);
    await p.waitForSelector('body:not(.loading)',{state:'attached'});
    assert.match(await p.title(),/Milky Way/);
    assert.equal(await p.isVisible('#film'),forceFallback);
    return p;
  }
  const radius=async(p)=>Number((await p.textContent('#value')).replace(/,/g,''));
  const waitRadius=(p,r)=>p.waitForFunction(r=>document.getElementById('value').textContent===r,r);
  const drag=async(p)=>{
    const b=await p.locator('#space').boundingBox();
    await p.mouse.move(.37*b.width,.5*b.height);await p.mouse.down();
    await p.mouse.move(.63*b.width,.52*b.height,{steps:5});await p.mouse.up();
  };
  try{
    const p=await page();
    await waitRadius(p,'181,000');
    assert.equal(await p.locator('#sun').isVisible(),true);
    await p.click('#sun');
    await p.waitForSelector('#visit:not([hidden])');
    assert.equal(await p.textContent('#objectName'),'Solar System');
    await p.click('button[aria-label="Explore Earth"]');
    await p.waitForFunction(()=>document.getElementById('objectName').textContent==='Earth');
    assert.match(await p.textContent('#facts'),/1 AU/);
    await p.click('#next');
    assert.equal(await p.textContent('#objectName'),'Mars');
    await p.click('#choose');
    await p.locator('#results button').filter({hasText:'Saturn'}).click();
    assert.equal(await p.textContent('#objectName'),'Saturn');
    await p.click('#orbitView');
    await p.click('#otherSystems');
    await p.fill('#find','trappist');
    await p.click('#results button');
    assert.equal(await p.textContent('#objectName'),'TRAPPIST-1');
    assert.match(await p.textContent('#facts'),/7 planets/);
    await p.click('#otherSystems');
    await p.fill('#find','Barnard');
    await p.locator('#results button').first().click();
    assert.match(await p.textContent('#objectName'),/Barnard/);
    await p.click('#leave');await waitRadius(p,'181,000');
    await p.click('#inside');await waitRadius(p,'26,600');
    await p.waitForTimeout(320);
    const pixelSample=()=>p.evaluate(()=>{
      const canvas=document.querySelector('canvas'),gl=canvas.getContext('webgl2');
      const out=new Uint8Array(32*32*4);
      gl.readPixels(canvas.width/2-16,canvas.height/2-16,32,32,gl.RGBA,gl.UNSIGNED_BYTE,out);
      if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL error');
      return out.reduce((a,b,i)=>a+(i%4===3?0:b),0);
    });
    const first=await pixelSample();assert(first>3000);
    await drag(p);await p.waitForTimeout(360);
    assert.notEqual(await pixelSample(),first);
    assert.equal(await radius(p),26600);
    await p.click('#core');await waitRadius(p,'14,700');
    await p.click('#galaxy');await waitRadius(p,'181,000');
    await p.click('#plus');await p.waitForTimeout(210);assert(await radius(p)<150000);
    await p.click('#minus');await p.waitForTimeout(210);assert(await radius(p)>160000);
    await p.mouse.move(640,400);await p.mouse.wheel(0,-320);
    await p.waitForTimeout(400);assert(await radius(p)<110000);
    await p.keyboard.press('2');await waitRadius(p,'26,600');
    await p.keyboard.down('w');await p.waitForTimeout(360);await p.keyboard.up('w');
    assert(await radius(p)<26500);
    await p.click('#labels');assert.equal(await p.getAttribute('#labels','aria-pressed'),'false');
    await p.click('#space',{position:{x:400,y:340}});
    await p.waitForSelector('body.clean',{state:'attached'});
    await p.keyboard.press('Escape');await p.waitForSelector('body:not(.clean)',{state:'attached'});
    await p.click('#build');await p.fill('#target','Orion Nebula');
    assert.match(await p.inputValue('#brief'),/Orion Nebula/);
    if(!web){
      await p.context().grantPermissions(['clipboard-read','clipboard-write']);
      await p.click('#copy');await p.waitForFunction(()=>document.querySelector('#copy').textContent==='Copied');
      assert.equal(await p.evaluate(()=>navigator.clipboard.readText()),await p.inputValue('#brief'));
    }
    await p.keyboard.press('Escape');await p.click('[data-open=downloads]');
    assert.equal(await p.locator('.file[download]').count(),2);
    for(const item of await p.locator('.file').all()){
      const [download]=await Promise.all([p.waitForEvent('download'),item.click()]);
      assert.equal(download.suggestedFilename(),await item.getAttribute('download'));
      await download.cancel();
    }
    await p.keyboard.press('Escape');
    await p.click('#replay');await waitRadius(p,'26,600');
    await p.waitForTimeout(180);await p.click('#play');await p.waitForTimeout(180);
    assert.equal(await p.getAttribute('#play','aria-label'),'Resume motion');
    await p.close();
    const phone=await page(true,false,false);
    await phone.tap('#systems');
    await phone.locator('#results button').first().tap();
    await phone.waitForSelector('#visit:not([hidden])');
    // Take a point-in-time reading. The planet keeps moving along its orbit.
    const earth=await phone.locator('button[aria-label="Explore Earth"]').boundingBox();
    await phone.touchscreen.tap(earth.x+earth.width/2,earth.y+earth.height/2);
    assert.equal(await phone.textContent('#objectName'),'Earth');
    await phone.waitForTimeout(1850);
    await phone.tap('#leave');
    await phone.tap('#galaxy');await waitRadius(phone,'181,000');
    await phone.tap('#inside');await waitRadius(phone,'26,600');await phone.waitForTimeout(270);
    await phone.tap('#inside');await phone.waitForTimeout(370);
    assert.equal(await phone.getAttribute('#inside','aria-pressed'),'true');
    await phone.waitForTimeout(4400);assert.equal(await radius(phone),26600);
    const gauge=await phone.locator('#distance').boundingBox();
    await phone.touchscreen.tap(gauge.x+gauge.width/2,gauge.y+gauge.height*.86);
    await phone.waitForTimeout(820);assert(await radius(phone)>120000);
    for(const [width,height] of [[320,568],[480,320],[768,1024],[844,390],[390,844]]){
      await phone.setViewportSize({width,height});await phone.waitForTimeout(100);
      assert.equal(await phone.evaluate(()=>document.body.scrollWidth<=innerWidth),true);
      for(const id of ['galaxy','inside','core','plus','minus','play','replay','build','systems']){
        assert(await phone.evaluate(id=>{
          const el=document.getElementById(id);
          const b=el.getBoundingClientRect();
          return el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
        },id),id+' obscured at '+width);
      }
    }
    await phone.close();
    const film=await page(false,true);
    await film.waitForFunction(()=>document.querySelector('video').readyState>=1);
    assert.equal(await film.evaluate(()=>document.querySelector('video').duration),24);
    assert.deepEqual(errors,[]);
    console.log((web?'WebKit':'Chrome')+' passed desktop, mobile, controls, downloads and fallback checks');
  }finally{await browser.close()}
}
run().catch(error=>{console.error(String(error.stack).slice(0,1000));process.exitCode=1});
