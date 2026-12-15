use serde::{Deserialize, Serialize};
macro_rules! model{($n:ident {$($k:ident:$t:ty),*$(,)?})=>{#[derive(Debug,Clone,Default,Serialize,Deserialize,PartialEq)] #[serde(default)] pub struct $n {$(pub $k:$t),*}}}
model!(Resource {
    code: String,
    name: String,
    unit: String,
    kind: String,
    price: f64,
    source: String
});
model!(Component {
    code: String,
    coef: f64,
    divisor: f64
});
model!(Analysis{code:String,name:String,unit:String,group:String,round_components:bool,components:Vec<Component>,overhead:f64,source:String});
model!(Detail {
    qty: f64,
    location: String,
    note: String
});
model!(Reading {
    rule: Option<Box<Rule>>,
    thickness_mm:f64,
    key: String,
    label: String,
    level: String,
    unit: String,
    qty: f64,
    source: String,
    stale: bool,
    uid:String,element_id:String,link:String,family:String,zone:String,method:String,dimensions:Option<[f64;3]>,choice:u8,edges:Vec<[f64;6]>
});
model!(Item{id:String,code:String,name:String,unit:String,group:String,location:String,analysis:String,price:f64,source:String,details:Vec<Detail>,readings:Vec<Reading>,override_qty:Option<f64>,reason:String,weekly:Vec<f64>,predecessor:String,rap:f64,rules:Vec<Rule>,bars:Vec<steel::Batch>});
model!(Fixed{id:String,code:String,name:String,unit:String,qty:f64,hsp:f64,weekly:Vec<f64>});
model!(Progress {
    id: String,
    week: usize,
    qty: f64,
    note: String,
    reviewer: String
});
model!(Baseline{name:String,date:String,items:Vec<Fixed>,progress:Vec<Progress>});
pub mod control;
model!(Project{rates_locked:bool,control:control::Control,templates:Vec<mapping::Template>,profiles:Vec<steel::Profile>,name:String,code:String,address:String,owner:String,consultant:String,contractor:String,period:String,profile:String,date:String,reviewer:String,items:Vec<Item>,resources:Vec<Resource>,analyses:Vec<Analysis>,overhead:f64,profit:f64,tax:f64,smkk:f64,rounding:f64,round_down:bool,model_path:String,last_sync:String,approved:bool,baselines:Vec<Baseline>,warnings:Vec<String>,model:String,notes:String,revision:u64});
impl Item {
    pub fn qty(&self) -> f64 {
        self.override_qty.unwrap_or_else(|| {
            self.details.iter().map(|d| d.qty).sum::<f64>()
                + self.readings.iter().map(Reading::value).sum::<f64>()
        })
    }
}
impl Project {
    pub fn hsp(&self, i: &Item) -> f64 {
        if i.analysis.is_empty() {
            i.price
        } else {
            self.analyses
                .iter()
                .find(|a| a.code == i.analysis)
                .map(|a| self.analysis_price(a))
                .unwrap_or_default()
        }
    }
    /// Positive recap rates replace the combined AHSP allowance. Keep the
    /// source percentages intact for switching back to the reference method.
    pub fn analysis_rate(&self, a: &Analysis) -> f64 {
        if self.overhead > 0. || self.profit > 0. { 0. } else { a.overhead }
    }
    pub fn analysis_price(&self, a: &Analysis) -> f64 {
        a.components
            .iter()
            .map(|c| {
                self.resources
                    .iter()
                    .find(|r| r.code == c.code)
                    .map(|r| {
                        let v = c.coef * r.price / if c.divisor > 0. { c.divisor } else { 1. };
                        if a.round_components {
                            (v * 100.).round() / 100.
                        } else {
                            v
                        }
                    })
                    .unwrap_or_default()
            })
            .sum::<f64>()
            * (1. + self.analysis_rate(a) / 100.)
    }
    pub fn direct(&self) -> f64 {
        self.items.iter().map(|i| self.hsp(i) * i.qty()).sum()
    }
    pub fn total(&self) -> f64 {
        let t = (self.direct() * (1. + (self.profit + self.overhead) / 100.) + self.smkk)
            * (1. + self.tax / 100.);
        if self.rounding > 0. {
            (if self.round_down {
                (t / self.rounding).floor()
            } else {
                (t / self.rounding).round()
            }) * self.rounding
        } else {
            t
        }
    }
}
model!(Rule {
    phase: Option<String>,
    cost_code: Option<String>,
    tags: Option<std::collections::BTreeMap<String,String>>,
    material_filter: String,
    category: String,
    family: String,
    type_name: String,
    method: String,
    unit: String,
    material: String,
    link: String,
    level: String,
    zone: String
});
pub mod export;
pub mod import;
pub mod mapping;
pub mod measure;
pub mod steel;

pub mod bridge;
pub mod engine;
mod print_ahsp;
pub mod reports;
mod paper;
pub mod book;

#[test]
fn exclusive_cost_methods() {
    let mut p = Project::default();
    p.resources.push(Resource{code:"R".into(),price:100000.,..Default::default()});
    for (code,rate) in [("A",15.),("B",10.)] {
        p.analyses.push(Analysis{code:code.into(),overhead:rate,components:vec![Component{code:"R".into(),coef:1.,..Default::default()}],..Default::default()});
        p.items.push(Item{analysis:code.into(),override_qty:Some(1.),..Default::default()});
    }
    assert_eq!(p.total().round(),225000.);
    p.profit=5.;
    assert_eq!(p.total().round(),210000.);
    p.overhead=10.;
    assert_eq!(p.direct(),200000.);
    assert_eq!(p.total().round(),230000.);
    p.smkk=10000.;
    p.tax=10.;
    assert_eq!(p.total().round(),264000.);
    p.profit=0.;
    p.overhead=0.;
    assert_eq!(p.direct().round(),225000.);
}
