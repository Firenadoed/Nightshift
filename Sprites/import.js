(function(){
  var source="E:/Nightshift/Sprites/Clubroom-2eecc98d07-edit.aseprite";
  app.open(source);
  var s=app.activeSprite;
  if(!s||s.filename.replace(/\\/g,'/')!==source||s.layerCount!==12||s.width!==288||s.height!==112)throw Error('Wrong source');
  for(var i=0;i<12;i++){
    for(var j=0;j<8;j++)if(!s.layer(i).cel(j))throw Error('Missing cel');
    if(s.layer(i).cel(8))throw Error('Extra frame');
  }
  s.saveAs("E:/Nightshift/Sprites/Clubroom-2eecc98d07-edit-MCP.aseprite",true);
  console.log('Nightshift: 12 layers, eight frames saved');
})();
