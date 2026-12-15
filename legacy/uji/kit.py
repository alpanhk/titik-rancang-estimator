from pathlib import Path
def edit(n,*pairs):
 p=Path(n);s=p.read_text()
 for a,b in pairs:
  assert a in s,a
  s=s.replace(a,b,1)
 p.write_text(s)
edit("revit/App.cs",("            app.ControlledApplication.DocumentChanged +=",r'''            Command<Setup5D>("Parameter\\n5D","Pratinjau dan pasang parameter opsional.", "M4,4 H28 V28 H4 Z M16,9 V23 M9,16 H23");
            Command<Fill5D>("Isi data\\n5D","Isi zona, gedung atau WBS kosong pada elemen terpilih.", "M4,4 H28 V28 H4 Z M8,11 H24 M8,19 H24");
            app.ControlledApplication.DocumentChanged +='''))
edit("revit/Exchange.cs",("BarData? Bar = null)","BarData? Bar = null, Dictionary<string,string>? Tags=null)"))
edit("revit/ModelScan.cs",("static readonly Dictionary<B, string> Categories","internal static readonly Dictionary<B, string> Categories"),('        var uid = e.UniqueId;', '''        if(e.get_Parameter(Setup5D.Id(8))?.AsInteger()==1){warnings.Add("TR_Exclude • "+batch.Name+" / "+e.Id);return;}
        var tags=new Dictionary<string,string>();
        for(int i=0;i<Setup5D.Names.Length;i++){
            if(i==8)continue;
            var v=Setup5D.Read(i<5?type:e,i);
            if(v.Length!=0)tags[Setup5D.Names[i]]=v;
        }
        var uid = e.UniqueId;'''),('geometry.ElementId,geometry.Zone,','geometry.ElementId,tags.GetValueOrDefault("TR_Zone",geometry.Zone),'),('BarData.Capture(rb,type):null));','BarData.Capture(rb,type):null,tags.Count==0?null:tags));'))
edit("src/bridge.rs",("pub struct Row {","pub struct Row {\n    pub tags: std::collections::BTreeMap<String,String>,"),("filter.is_empty()\n            || format!",'filter.is_empty() || self.tags.iter().any(|(k,v)|format!("{k} {v}").to_lowercase().contains(filter))\n            || format!'))
edit("revit/Exchange.cs",("Dictionary<string,string>? Tags=null","Dictionary<string,string>? Tags=null"))
edit("revit/ModelScan.cs",("tags.Count==0?null:tags","tags"))
edit("src/mapping.rs",("pub struct Template {","pub struct Template {\n    pub tag:String,"),("|| !contains(&r.phase",'''|| (!t.tag.trim().is_empty()&&!t.tag.split_once('=').is_some_and(|(k,v)|!v.trim().is_empty()&&r.tags.iter().any(|(name,value)|name.eq_ignore_ascii_case(k.trim())&&value.trim().eq_ignore_ascii_case(v.trim()))))
                    || !contains(&r.phase'''))
edit("src/workshop.rs",("&& t.code == r.code","&& t.tag == r.tag && t.code == r.code"),('field(ui, "Kode assembly", &mut w.rule.code, 105.);','field(ui, "Kode assembly", &mut w.rule.code, 105.);field(ui,"Parameter 5D • TR_WBS=A01",&mut w.rule.tag,205.);'))
edit("setup.iss",("4.0.0-rc.1","4.0.0-rc.2"),("RC1-Evaluasi","RC2-Evaluasi"),("RC1-Setup","RC2-Setup"),('[Files]',r'''[Files]
Source: "revit\TR-5D-Parameters.txt"; DestDir: "{app}\revit-rc2"; Components: revit; Flags: ignoreversion
Source: "dist\Panduan-Model-5D\Panduan-Model-Revit.pdf"; DestDir: "{app}"; Flags: ignoreversion'''))
p=Path("setup.iss");p.write_text(p.read_text().replace("revit-volume31","revit-rc2"))
edit("src/main.rs",("v4.0 • Pratinjau","v4.0 RC2"))
for f in ["Cargo.toml","Cargo.lock"]:edit(f,("4.0.0-rc.1","4.0.0-rc.2"))

