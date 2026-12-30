// Build from this checkout only. There is no JS loader on the receiving end.
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const [version,out]=process.argv.slice(2);
const read=name=>fs.readFileSync(path.join(__dirname,"../src/ui",name),"utf8");
const ctx=vm.createContext(Object.create(null));
for(const f of ["regions.js","breeze.js","still.js","hours.js","scenery.js","render.js"])
  vm.runInContext(read(f),ctx,{filename:f,timeout:5000});
const data=vm.runInContext("({shaders:[fragment,gardenFragment,animalFragment,landscapeFragment,hoursFragment],regions:motionRegions})",ctx);
const pack={format:1,base:"7.2.0",version,css:read("style.css"),...data};
fs.writeFileSync(out,JSON.stringify(pack),{flag:"wx"});
