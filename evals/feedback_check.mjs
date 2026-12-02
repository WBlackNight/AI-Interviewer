import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

class Node {
  constructor() { this.events={}; this.attributes={}; this.children=[]; this.dataset={}; this.hidden=true; }
  addEventListener(name, fn) { this.events[name]=fn; }
  append(...nodes) { this.children.push(...nodes); }
  setAttribute(name,value) { this.attributes[name]=value; }
  getAttribute(name) { return this.attributes[name]; }
  closest() { return root; }
  contains(target) { return target===this; }
  focus() { this.focused=true; }
}
const events={}, timers=new Map(), storage=new Map(), body=new Node(); let sequence=0;
const setTimer=(fn,ms)=>{timers.set(++sequence,{fn,ms});return sequence;};
const environment={document:{body,createElement:()=>new Node()},
  addEventListener:(name,fn)=>{events[name]=fn;},setTimeout:setTimer,clearTimeout:id=>timers.delete(id),
  sessionStorage:{getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value),removeItem:key=>storage.delete(key)},Date};
vm.runInNewContext(readFileSync(new URL('../ui/shared/feedback.js',import.meta.url),'utf8'),environment);
const box=body.children[0], [message,close]=box.children;
events['app:notice']({detail:{message:'保存成功',type:'success'}});
assert.equal(message.textContent,'保存成功');assert.equal(box.attributes.role,'status');
assert.equal([...timers.values()][0].ms,2000);
events['app:notice']({detail:{message:'保存失败',type:'error'}});
assert.equal(timers.size,1);assert.equal(box.attributes.role,'alert');assert.equal(message.textContent,'保存失败');
[...timers.values()][0].fn();assert.equal(box.hidden,true);assert.equal(message.textContent,'');
storage.set('ui:notice',JSON.stringify({message:'登录成功',expires:Date.now()+1000}));events.pageshow();
assert.equal(message.textContent,'登录成功');assert.equal(storage.has('ui:notice'),false);
events['account:changed']();assert.equal(box.hidden,true);
storage.set('ui:notice',JSON.stringify({message:'过期提示',expires:0}));events.pageshow();assert.equal(box.hidden,true);
events['app:notice']({detail:{message:'完成'}});close.events.click();assert.equal(timers.size,0);

console.log('Passed: 2s notices, replacement, dismissal, and route restoration.');
