import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const modules = 'C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1130-1169-0_26.1130.1169.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules';
const require = createRequire(pathToFileURL(path.join(modules, 'artifact-entry.cjs')));
const { Presentation, PresentationFile } = await import(pathToFileURL(require.resolve('@oai/artifact-tool')).href);
const helpers = 'C:/Users/admin/.codex/plugins/cache/openai-primary-runtime/presentations/26.1130.11929/skills/presentations/container_tools';
const { defineLayoutSlot, fillLayoutSlot } = await import(pathToFileURL(path.join(helpers, 'native_layout_slots.mjs')).href);
const { makeSpeakerNotesParagraphs, finalizePresentation } = await import(pathToFileURL(path.join(helpers, 'artifact_tool_utils.mjs')).href);

const workspaceDir = 'E:/cxy';
const build = path.join(workspaceDir, '.ppt-role-build');
const output = path.join(build, 'verified-final');
const roles = JSON.parse(await fs.readFile(path.join(build, 'refined.json'), 'utf8'));
const assets = JSON.parse(await fs.readFile(path.join(build, 'assets.json'), 'utf8'));

const w = 1280;
const h = 720;
const font = 'Microsoft YaHei';
const ink = '#152A3E';
const body = '#31485C';
const muted = '#536B7D';
const line = '#D8E2E9';
const light = '#F4F7FA';
const noLine = {style: 'solid', fill: 'none', width: 0};
const pos = (left,top,width,height) => ({left,top,width,height});
const style = (size, color, extra = {}) => ({
  typeface:font, fontSize:size+'pt', color, insets:0,
  verticalAlignment:'middle', autoFit:'none', wrap:'square', ...extra
});

function rect(scope, name, position, fill) {
  return scope.shapes.add({name, geometry:'rect', position, fill, line:noLine});
}

function headingCheck(value) {
  if (/[。.]$/.test(value)) throw new Error('Heading ends in a period: '+value);
  return value;
}

function tx(scope, name, value, position, size, color, extra = {}) {
  const shape = scope.shapes.add({name, geometry:'textbox', position, fill:'none', line:noLine});
  shape.text = name === 'Panel heading' || name === 'Title' || name === 'Subtitle' ? headingCheck(value) : value;
  shape.text.style = style(size, color, extra);
  return shape;
}

function setupLayouts(pres, role) {
  const bodyMaster = pres.masters.add(role.role+'正文');
  const coverMaster = pres.masters.add(role.role+'封面');
  const content = pres.layouts.add('操作讲解');
  const cover = pres.layouts.add('岗位封面');
  content.setParentLayoutId(bodyMaster.id);
  cover.setParentLayoutId(coverMaster.id);

  rect(content, 'Color bar', pos(0,0,1280,8), role.theme);
  rect(content, 'Footer divider', pos(56,662,1168,1), line);
  tx(content,'Footer','生产管理系统   /   '+role.role,pos(56,672,500,24),11,muted);
  const contentTitle = defineLayoutSlot(content,{
    name:'Title',type:'title',index:0,position:pos(56,38,1168,70),
    style:style(32,ink,{bold:true})
  });
  const contentSub = defineLayoutSlot(content,{
    name:'Subtitle',type:'subtitle',index:1,position:pos(57,111,1167,43),
    style:style(17,muted,{verticalAlignment:'top'})
  });

  const coverTitle = defineLayoutSlot(cover,{
    name:'Title',type:'title',index:0,position:pos(88,255,1100,106),
    style:style(53,'#FFFFFF',{bold:true})
  });
  const coverSub = defineLayoutSlot(cover,{
    name:'Subtitle',type:'subtitle',index:1,position:pos(92,390,1080,60),
    style:style(23,'#E1EEF2',{verticalAlignment:'top'})
  });
  return {content,cover,contentTitle,contentSub,coverTitle,coverSub};
}

function notes(slide, role, cue, source) {
  slide.speakerNotes.text = makeSpeakerNotesParagraphs({
    cues:[cue],
    sources:['《生产管理系统 '+role.role+'操作手册》'+source],
  });
}

function base(pres, layouts, title, subtitle) {
  const slide = pres.slides.add({layoutId:layouts.content.id});
  slide.background.fill = '#FFFFFF';
  fillLayoutSlot(slide, layouts.contentTitle, headingCheck(title));
  fillLayoutSlot(slide, layouts.contentSub, headingCheck(subtitle));
  return slide;
}

function coverPage(pres, layouts, role) {
  const slide = pres.slides.add({layoutId:layouts.cover.id});
  slide.background.fill = role.dark;
  rect(slide,'Cover accent',pos(92,204,76,6),'#A9D6CC');
  tx(slide,'System','生产管理系统 / 岗位操作培训',pos(92,100,1000,45),19,'#E1EEF2');
  fillLayoutSlot(slide, layouts.coverTitle, role.role+'操作宣讲');
  fillLayoutSlot(slide, layouts.coverSub, headingCheck(role.tag));
  notes(slide, role, role.opening, '导读');
}

function band(slide, label, text, role, y = 593) {
  rect(slide,'Status highlight',pos(56,y,1168,52),role.pale);
  rect(slide,'Status accent',pos(56,y,4,52),role.theme);
  tx(slide,'Status label',label,pos(72,y+3,98,46),16,role.theme,{bold:true});
  tx(slide,'Status text',text,pos(182,y+3,1024,46),17,ink);
}

function overview(pres, layouts, role) {
  const slide = base(pres,layouts,'岗位职责与交接',role.goal.replace(/。$/,''));
  for (const [i,[title,description]] of role.flow.entries()) {
    const y = 184+i*124;
    tx(slide,'Step number',String(i+1).padStart(2,'0'),pos(57,y+6,73,54),29,role.theme,{bold:true});
    tx(slide,'Panel heading',title,pos(146,y+1,1058,43),24,ink,{bold:true});
    tx(slide,'Step explanation',description,pos(146,y+49,1058,36),19,body);
    if (i<role.flow.length-1) rect(slide,'Step divider',pos(146,y+105,1078,1),line);
  }
  band(slide,'岗位交接',role.handoff,role);
  notes(slide, role, '请学员用自己的话说出这项工作的输入、完成标志和下一位处理人。', '导读「按这个顺序操作」「开始前先看这里」');
}

async function screenshot(slide, role, width, height, index) {
  const bytes = await fs.readFile(path.join(build,role.role,'image'+index+'.png'));
  slide.images.add({
    blob:bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),
    contentType:'image/png', alt:role.role+'操作手册截图 '+index, fit:'contain',
    position:pos(56+(702-width)/2,166+(402-height)/2,width,height)
  });
}

async function screenPage(pres, layouts, role, [title,menu,number,steps,reminder,cue]) {
  const slide=base(pres,layouts,title,menu);
  rect(slide,'Screenshot background',pos(56,166,702,402),light);
  const [sw,sh] = assets[role.role]['image'+number];
  const scale = Math.min(702/sw, 402/sh);
  await screenshot(slide, role, sw*scale,sh*scale,number);
  for (const [i,[label,description]] of steps.entries()) {
    const y=166+i*135;
    tx(slide, 'Step number',String(i+1).padStart(2,'0'),pos(790,y,40,34),14,role.theme,{bold:true});
    tx(slide, 'Panel heading',label,pos(835,y,389,38),19,ink,{bold:true});
    tx(slide, 'Step explanation',description,pos(835,y+39,389,86),17,body,{verticalAlignment:'top',wrap:'none'});
    if (i<steps.length-1) rect(slide,'Step divider',pos(790,y+125,434,1),line);
  }
  tx(slide,'Screenshot caption','手册截图，记录仅供演示',pos(56,569,702,20),10.5,muted);
  band(slide,'操作提示',reminder,role);
  notes(slide, role, cue, '第 '+number+' 节（含原始截图）');
}

function exercise(pres, layouts, role) {
  const slide = base(pres,layouts,'现场演练','请先口述入口和步骤，再对照课件核查');
  for (const [i,[prompt,answer]] of role.practice.entries()) {
    const y=202+i*185;
    tx(slide,'Exercise number',String(i+1).padStart(2,'0'),pos(56,y+1,75,64),33,role.theme,{bold:true});
    tx(slide,'Panel heading',prompt,pos(149,y,1060,53),26,ink,{bold:true});
    tx(slide,'Answer',answer,pos(150,y+64,1044,72),21,body,{verticalAlignment:'top'});
    if (i===0) rect(slide,'Exercise divider',pos(149,y+153,1075,1),line);
  }
  notes(slide, role, role.close, '操作步骤及常见问题');
}

async function finish(role, draft, finalPath) {
  return finalizePresentation({
    workspaceDir, candidatePath:draft, finalPath,
    pythonExecutable:'C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1130-1169-0_26.1130.1169.0_x64__3k8sg7r9htsxt/dependencies/python/python.exe',
    integrityValidatorPath:path.join(helpers,'inspect_presentation_package_integrity.py'),
    layoutValidatorPath:path.join(helpers,'inspect_presentation_layout_geometry.py'),
    layoutArgs:['--expected-slide-size-emu','12192000,6858000','--validate-bullet-geometry'],
    explicitTotalSlideCount:role.slides.length+3,
    fontPolicy:{basis:'design',families:[font]},
    verifyArtifactToolImport:true,
    receiptPath:path.join(build,role.role+'-validation-final.json'),
  });
}

for (const role of roles.filter(role=>!process.argv[2] || role.role === process.argv[2])) {
  const pres = Presentation.create({slideSize:{width:w,height:h}});
  const layouts=setupLayouts(pres,role);
  coverPage(pres,layouts,role);
  overview(pres,layouts,role);
  for (const info of role.slides) await screenPage(pres,layouts,role,info);
  exercise(pres,layouts,role);
  const draft=path.join(build,role.role+'-draft-final.pptx');
  await (await PresentationFile.exportPptx(pres)).save(draft);
  const images=path.join(build,role.role+'-render-final');
  await fs.mkdir(images,{recursive:true});
  for (const [i,slide] of pres.slides.items.entries()) {
    const preview=await pres.export({slide,format:'png',scale:1});
    await fs.writeFile(path.join(images,String(i+1).padStart(2,'0')+'.png'),new Uint8Array(await preview.arrayBuffer()));
  }
  if (!process.env.ROLE_DRAFT_ONLY) {
    await fs.mkdir(output,{recursive:true});
    const finalPath=path.join(output,'生产管理系统｜'+role.role+'操作宣讲.pptx');
    await finish(role,draft,finalPath);
    console.log(role.role, pres.slides.items.length, finalPath);
  } else console.log(role.role, pres.slides.items.length, draft);
}





